// ================= SAFETY CRASH MAT =================
// Safety Trials on the plaza, the Freight Yard, the Car Wash and the mall lay a foam crash mat in the landing zone, in a different lane each attempt. Landing on it softens
// every hit that lands on the foam, the bullseye most of all, so aiming, braking and air steering have a target
// you can see. (The skatepark's green runoff, the Parkade's exit lane and the Mercy Ramp's drop-off box are
// those stages' own targets.) The mat has no collider: it drapes over the ground (stair noses included) and swaps the surface
// of any ground hit inside its footprint for foam.
const SafetyMat = (() => {
  // x, z: the centre lane's middle; jz: how far the mat may slide along the run; lane: the side lanes' offset.
  // The plaza's half of the stairs is too narrow for side lanes (centre rail one side, cheek wall the other),
  // so its lanes run down the stairs instead: close in, the mid landing, or further down.
  // reach: where the rider first touches down for a launch at charge 0, 0.1 ... 1 (aimed straight, no air input),
  // so the charge meter's gold band can sit on the launch that reaches this attempt's mat.
  const STAGES = {
    // At arrivals the belt limits how much speed the charge can add. Vary depth inside its measured range.
    airport: {x:0,z:8.74,jz:.03,lane:.19,axis:'z',reach:[8.4,8.65,9.02,10.13,11.4,11.45,11.85,14.12,14.36,14.89,15.03]},
    plaza: { x: -1.65, z: 1.0, jz: 0.2, lane: 1.2, axis: 'z', reach: [-3.66, -2.91, -0.73, -0.05, 0.77, 1.18, 1.89, 2.56, 3.38, 4.05, 4.93] },
    'loading-dock': { x: 0, z: 6.0, jz: 0.7, lane: 2.8, reach: [0.99, 1.73, 2.63, 3.44, 4.27, 5.17, 6.04, 6.3, 6.14, 6.71, 9.51] },
    // the Car Wash is the final exam: the mat lies in the foam pit, at its front, middle or back, so charge (and
    // the brake) set the distance. The pit's foam is firmer in Safety, so the mat is still the soft spot.
    carwash: { x: 0, zs: [10.4, 12.6, 14.8], jz: 0.25, jx: 1.2, axis: 'z', names: ['at the front of the pit', 'mid-pit', 'at the back of the pit'], reach: [9.24, 9.33, 10.26, 11.12, 11.83, 12.83, 13.78, 14.49, 15.33, 18.02, 19.34] },
    // the mall's mat floats in the fountain, left or right of the jet (only two lanes fit inside the rim)
    mall: { x: 0, z: MALL_FOUNTAIN.z, jz: 0.2, lane: 1.65, lanes: [-1, 1], reach: MALL_REACH },
  };
  const W = 2.3, L = 3.0, BULL = 0.62, LIFT = 0.05;
  const SURF_MAT = { name: 'Crash mat', hard: 0.55, foam: true };
  const SURF_BULL = { name: 'Crash mat', hard: 0.42, foam: true, bull: true };
  const GRADES = {
    bull: { label: 'Bullseye', color: '#ffd23f' },
    mat: { label: 'On the mat', color: '#86f4cb' },
    miss: { label: 'Missed the mat', color: '#ffb36b' },
  };
  let current = null, lastLane = null, attempt = 0;

  const texture = (() => {
    const c = document.createElement('canvas'), px = 112;
    c.width = Math.round(W * px); c.height = Math.round(L * px);
    const g = c.getContext('2d'), cx = c.width / 2, cy = c.height / 2;
    const grad = g.createLinearGradient(0, 0, c.width, c.height);
    grad.addColorStop(0, '#2f7be0'); grad.addColorStop(1, '#2361c2');
    g.fillStyle = grad; g.fillRect(0, 0, c.width, c.height);
    // foam panels and a stitched border
    g.strokeStyle = 'rgba(10,30,70,.35)'; g.lineWidth = 3;
    for (let y = c.height / 3; y < c.height - 1; y += c.height / 3) { g.beginPath(); g.moveTo(0, y); g.lineTo(c.width, y); g.stroke(); }
    g.fillStyle = '#163f86'; const b = 12;
    g.fillRect(0, 0, c.width, b); g.fillRect(0, c.height - b, c.width, b); g.fillRect(0, 0, b, c.height); g.fillRect(c.width - b, 0, b, c.height);
    g.setLineDash([8, 7]); g.strokeStyle = '#9cc4ff'; g.lineWidth = 2; g.strokeRect(b + 4, b + 4, c.width - 2 * b - 8, c.height - 2 * b - 8); g.setLineDash([]);
    // target: a white outer ring, then the red and white bullseye
    const ring = (r, color, width) => { g.beginPath(); g.arc(cx, cy, r * px, 0, Math.PI * 2); g.strokeStyle = color; g.lineWidth = width; g.stroke(); };
    ring(0.98, '#ffffff', 7);
    g.beginPath(); g.arc(cx, cy, BULL * px, 0, Math.PI * 2); g.fillStyle = '#e8463a'; g.fill();
    ring(BULL, '#ffffff', 6); ring(BULL * 0.62, '#ffffff', 6);
    g.beginPath(); g.arc(cx, cy, BULL * 0.24 * px, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill();
    // a red cross at the near end, so the mat reads as the ER's from the start deck
    g.fillStyle = '#ffffff'; g.fillRect(cx - 26, 30, 52, 52);
    g.fillStyle = '#e8463a'; g.fillRect(cx - 7, 36, 14, 40); g.fillRect(cx - 20, 49, 40, 14);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  })();
  const geometry = new THREE.PlaneGeometry(W, L, 12, 18);
  geometry.rotateX(-Math.PI / 2);
  const base = geometry.attributes.position.array.slice();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: texture, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -2 }));
  mesh.receiveShadow = true; mesh.visible = false;
  scene.add(mesh);
  // a beacon over the mat, so it can be found from the start deck, where the landing is out of sight below the lip
  const beacon = (() => {
    const g = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.4, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x8cc4ff, transparent: true, opacity: 0.55, depthWrite: false, fog: false }));
    beam.position.y = 1.7; g.add(beam);
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    x.beginPath(); x.arc(64, 64, 58, 0, Math.PI * 2); x.fillStyle = '#ffffff'; x.fill(); x.lineWidth = 8; x.strokeStyle = '#2361c2'; x.stroke();
    x.fillStyle = '#e8463a'; x.fillRect(52, 26, 24, 76); x.fillRect(26, 52, 76, 24);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, fog: false }));
    icon.scale.setScalar(0.62); icon.position.y = 3.6; g.add(icon);
    g.visible = false; scene.add(g);
    return { g, icon };
  })();

  // the foam lies over the ground and bridges stair edges, so it sits on the step noses rather than in each step
  const drape = (x, z) => Math.max(groundAt(x, z), groundAt(x, z - 0.2), groundAt(x, z + 0.2)) + LIFT;

  function place(lane, seedKey) {
    current = null; mesh.visible = false;
    const stage = STAGES[activeCourse.id];
    if (!isSafety() || !stage) return null;
    const r = seedKey ? seededRandom(seedKey) : balanceSeed !== null ? seededRandom(`${balanceSeed}:mat:${activeCourse.id}:${attempt}`) : Math.random;
    attempt++;
    // never the same lane twice running, so each attempt asks for a different line
    if (lane == null) {
      const lanes = (stage.lanes ?? [-1, 0, 1]).filter(l => l !== lastLane);
      lane = lanes[Math.floor(r() * lanes.length)];
    }
    lastLane = lane;
    const along = stage.axis === 'z';
    const x = stage.x + (along ? 0 : lane * stage.lane) + (r() * 2 - 1) * (stage.jx ?? 0);
    const z = (stage.zs ? stage.zs[lane + 1] : stage.z + (along ? lane * stage.lane : 0)) + (r() * 2 - 1) * stage.jz;
    const pos = geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = base[i * 3] + x, vz = base[i * 3 + 2] + z;
      pos.setXYZ(i, base[i * 3], drape(vx, vz), base[i * 3 + 2]);
    }
    pos.needsUpdate = true;
    geometry.computeVertexNormals(); geometry.computeBoundingSphere();
    mesh.position.set(x, 0, z);
    mesh.visible = true;
    beacon.g.position.set(x, drape(x, z), z); beacon.g.visible = true;
    current = { x, z, lane, course: activeCourse.id, used: false };
    return current;
  }

  // props flagged matClear (the Car Wash's foam cubes) stay out of the mat's footprint, so you can see it
  function covers(pos) {
    if (!current || !isSafety()) return false;
    return Math.abs(pos.x - current.x) < W / 2 + 0.35 && Math.abs(pos.z - current.z) < L / 2 + 0.35;
  }
  function hide() { current = null; mesh.visible = false; beacon.g.visible = false; }
  // the title screen shows the mat the next attempt will use; starting a run commits to it, and the run after gets a new lane
  // the Daily Drill fixes the mat: the same lane and spot every attempt, for everyone on that day
  function preview() {
    if (!isSafety() || !STAGES[activeCourse.id]) return hide();
    if(Circuit.care){
      const key=Circuit.matKey;
      if(current?.tripKey!==key){
        const lanes=STAGES[activeCourse.id].lanes??[-1,0,1];
        place(lanes[Math.floor(seededRandom(key)()*lanes.length)],key);
        current.tripKey=key;
      }
      mesh.visible=beacon.g.visible=true;return;
    }
    const drill = Drill.active?.course === activeCourse.id ? Drill.active : null;
    if (drill) {
      if (current?.drill === drill.date && current.course === activeCourse.id) { mesh.visible = beacon.g.visible = true; return; }
      place(drill.lane, `drill:${drill.date}:${activeCourse.id}`);
      if (current) current.drill = drill.date;
      return;
    }
    if (current && current.course === activeCourse.id && !current.used && !current.drill && !current.tripKey) { mesh.visible = beacon.g.visible = true; return; }
    place();
  }
  function next() {
    preview();
    if (current) current.used = true;
  }

  // where a point sits relative to the mat: on the bullseye, on the mat, or off it (and how far off)
  function rate(x, z) {
    if (!current) return null;
    const dx = x - current.x, dz = z - current.z;
    if (Math.hypot(dx, dz) <= BULL) return { grade: 'bull', miss: 0 };
    const ox = Math.max(0, Math.abs(dx) - W / 2), oz = Math.max(0, Math.abs(dz) - L / 2);
    if (!ox && !oz) return { grade: 'mat', miss: 0 };
    return { grade: 'miss', miss: Math.hypot(ox, oz) };
  }

  // a ground hit inside the footprint lands on foam instead. Surfaces with a Safety hardness (the Car Wash pit)
  // use it in Safety Trials, so the mat stays the softest place to land.
  const firm = surf => surf.safetyHard ? (surf.firm ||= { ...surf, hard: surf.safetyHard, safetyHard: 0 }) : surf;
  function surface(point, surf) {
    surf = firm(surf);
    if (!current || surf.metal || surf.foam) return surf;
    if (point.y - groundAt(point.x, point.z) > 0.55) return surf;
    const r = rate(point.x, point.z);
    if (!r || r.grade === 'miss') return surf;
    const foam = r.grade === 'bull' ? SURF_BULL : SURF_MAT;
    return foam.hard < surf.hard ? foam : surf;
  }

  // the first touchdown of a run is graded against the mat
  function landed(x, z) {
    const r = rate(x, z);
    if (!r) return null;
    return { ...r, ...GRADES[r.grade] };
  }

  // the foam catches: while the body lies on it, sideways speed bleeds off, so a mat landing stays a mat landing
  // instead of carrying on down the stairs at full pace
  function step(h) {
    if (!current || G.state !== 'ragdoll') return;
    let on = 0;
    for (const k of ORDER) {
      const b = RB[k], p = b.translation();
      const r = rate(p.x, p.z);
      if (!r || r.grade === 'miss' || p.y - drape(p.x, p.z) > 0.3) continue;
      on++;
      const keep = Math.exp(-(r.grade === 'bull' ? 5 : 3.6) * h), v = b.linvel(), w = b.angvel();
      b.setLinvel({ x: v.x * keep, y: v.y, z: v.z * keep }, true);
      b.setAngvel({ x: w.x * keep, y: w.y * keep, z: w.z * keep }, true);
    }
    const s = RUN.safe;
    if (!on || !s) return;
    s.onMat = (s.onMat || 0) + h;
    // Catch a braced rider as a whole. Slowing just the feet trips them on the stairs.
    if (RUN.rescue && s.onMat <= 0.32 && Safety.onMat(RUN) &&
        (s.pose === 'upright' || s.pose === 'back') && (s.brace === 'perfect' || s.brace === 'good')) {
      const keep = Math.exp(-(s.brace === 'perfect' ? 8 : 5) * h);
      for (const k of ORDER) {
        const b = RB[k], v = b.linvel();
        b.setLinvel({ x:v.x * keep, y:v.y, z:v.z * keep }, true);
      }
    }
  }
  // the beacon bobs while you line up, and fades once the rider is in the air
  function update(dt, t) {
    if (!beacon.g.visible) return;
    beacon.icon.position.y = 3.6 + Math.sin(t * 2.4) * 0.08;
    const show = G.state === 'title' || G.state === 'aim' || G.state === 'rolling';
    const o = beacon.icon.material.opacity, target = show ? 1 : 0;
    if (o !== target) {
      const next = target > o ? Math.min(1, o + dt * 4) : Math.max(0, o - dt * 4);
      beacon.icon.material.opacity = next; beacon.g.children[0].material.opacity = next * 0.55;
    }
  }
  // which way the mat is from the start, as the screen shows it (+x is screen-left)
  function laneName(id, lane) {
    const stage = STAGES[id];
    if (!stage) return '';
    if (stage.axis === 'z') return (stage.names ?? ['close in', 'mid-way', 'further down'])[lane + 1];
    return lane === 0 ? 'straight ahead' : lane > 0 ? 'on the left' : 'on the right';
  }
  function side() { return current ? laneName(current.course, current.lane) : ''; }

  // credits on the report
  function skill(target) {
    if (target?.grade === 'bull') return ['Bullseye', 6];
    if (target?.grade === 'mat') return ['On the mat', 3];
    return null;
  }

  // the charge band that lands on the current mat: [low, high], or null with no mat
  function power() {
    const reach = STAGES[activeCourse.id]?.reach;
    if (!current || !reach) return null;
    let charge = current.z <= reach[0] ? 0 : 1;
    for (let i = 1; i < reach.length; i++) {
      if (current.z <= reach[i]) { charge = (i - 1 + (current.z - reach[i - 1]) / (reach[i] - reach[i - 1])) / 10; break; }
    }
    charge = clamp(charge, 0.06, 0.94);
    return [charge - 0.06, charge + 0.06];
  }

  return {
    // The Human Catch mat moves across the flat yard, so no stair geometry needs rebuilding.
    slide(x) {
      if (current?.course === 'loading-dock' && Number.isFinite(x))
        current.x = mesh.position.x = beacon.g.position.x = x;
    },
    place, hide, preview, next, covers, rate, step, update, side, laneName, surface, landed, skill, power,
    has: id => !!STAGES[id] && (id!=='airport'||Circuit.care),
    get current() { return current; },
    GRADES, BULL, W, L,
  };
})();
