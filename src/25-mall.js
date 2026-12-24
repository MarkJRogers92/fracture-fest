// ================= FINAL SALE MALL (seventh course) =================
// A two-storey mall atrium under a glass skylight. The cart starts on the upper floor and rides the down-escalator,
// whose moving steps add speed, to a short mezzanine landing whose edge is the lip. How far you fly picks the landing:
//   short  polished tile at the foot of the escalator (hard)
//   middle the fountain (soft: the Safety Trials target)
//   long   the food court: tables and chairs scatter, and the longest flights reach the shop window at the far end
// Breakable glass (escalator balustrades, the pretzel kiosk's sneeze guard, the shop window) comes from Glass.
// The sun comes from the far end (+z), so the far end stays low with glass above it and the floor stays lit.
const MALL_TOP = 5.2, MALL_DECK_START = -34, MALL_RUN_START = -22, MALL_RUN_FLAT = -5, MALL_BOTTOM = 1.2, MALL_LIP = 0, MALL_LIP_Y = 2.2;
const MALL_HALF = 2.6;                                // half width of the down-escalator
const MALL_WALL_X = 14, MALL_BALCONY_X = 10, MALL_END_Z = 32, MALL_ROOF_Y = 11.5;
const MALL_FOUNTAIN = { x: 0, z: 11, r: 3.5, water: 0.4, rim: 0.6 };
const MALL_FOOD = { z0: 15.5, z1: 24 };
const MALL_WINDOW_Z = 27, MALL_WINDOW_HALF = 6, MALL_SHOP_H = 4.5;
// Safety: where the rider first touches down for a launch at charge 0, 0.1 ... 1 (aimed straight, no air input)
const MALL_REACH = [11.5, 11.88, 12.78, 13.46, 14.89, 15.87, 17.09, 17.12, 18.06, 20.11, 20.82];
const MALL_UP_X = 6.3, MALL_UP_HALF = 1.2;          // the up-escalator alongside (scenery with a collider)

const MALL_SURF = {
  deck: { name: 'Upper floor', hard: 1.0, jolt: 1.5 },
  escalator: { name: 'Escalator', hard: 0.95, jolt: 3.4, metal: true },
  rail: { name: 'Escalator rail', hard: 1.1, metal: true, jolt: 1.2 },
  skirt: { name: 'Escalator side', hard: 1.05, metal: true },
  tile: { name: 'Mall tile', hard: 1.02 },
  fountain: { name: 'Fountain', hard: 0.26, safetyHard: 0.8, water: true },
  rim: { name: 'Fountain rim', hard: 1.0 },
  jet: { name: 'Fountain jet', hard: 0.9 },
  table: { name: 'Food court table', hard: 0.7 },
  chair: { name: 'Food court chair', hard: 0.55 },
  kiosk: { name: 'Pretzel kiosk', hard: 0.9 },
  mannequin: { name: 'Mannequin', hard: 0.5 },
  shopfront: { name: 'Shopfront', hard: 1.0 },
  planter: { name: 'Planter', hard: 0.9 },
  column: { name: 'Column', hard: 1.1 },
  wall: { name: 'Mall wall', hard: 1.05 },
};

function mallRunY(z) {
  if (z <= MALL_RUN_START) return MALL_TOP;
  // the same quartic as the car wash in-run (gentle over the brow, firmer at the bottom), then a short rise to the lip
  if (z <= MALL_RUN_FLAT) { const u = (z - MALL_RUN_START) / (MALL_RUN_FLAT - MALL_RUN_START); return MALL_TOP - (MALL_TOP - MALL_BOTTOM) * (u * u + 2 * u ** 3 - 2 * u ** 4); }
  const k = (Math.min(z, MALL_LIP) - MALL_RUN_FLAT) / (MALL_LIP - MALL_RUN_FLAT);
  return MALL_BOTTOM + (MALL_LIP_Y - MALL_BOTTOM) * k * k;
}
function mallGroundAt(x, z) {
  const ax = Math.abs(x);
  if (ax <= MALL_HALF + 0.4 && z >= MALL_RUN_START && z <= MALL_LIP) return mallRunY(z);
  if (z < MALL_RUN_START && ax < MALL_WALL_X) return MALL_TOP;
  if (ax >= MALL_BALCONY_X && ax < MALL_WALL_X && z < MALL_WINDOW_Z) return MALL_TOP;
  if (Math.hypot(x - MALL_FOUNTAIN.x, z - MALL_FOUNTAIN.z) < MALL_FOUNTAIN.r - 0.2) return MALL_FOUNTAIN.water;
  return 0;
}

// Escalator belt, tread animation, the fountain's splash and jet. The course descriptor wires it into the run.
const Mall = (() => {
  const BELT_ACC = 1.2, BELT_MAX = 15, TREAD_GAP = 0.42, TREAD_SPEED = 0.6;
  let belt = true, splashes = 0, treads = null, upTreads = null, splashT = -Infinity, chimeIn = 8, chimes = 0, paIn = 0;
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Euler();
  // Store the splash origin and particle launch velocities once per hit. Seeking the
  // replay asks for positions at an absolute time, including before the first hit.
  // The water's own clock: G.simT stands still on the title and in Course Scout, where the fountain should still flow.
  let bursts = [], dropMesh, lastTreadTime, flow = 0;
  const up = V3(0,1,0);
  const DROPS = 140, clock = { value: 0 }, ripple = { value: new THREE.Vector3(0, 0, -10) };
  // Keep the recorded splash time available when scrubbing. Reduced
  // motion holds the pool shader still and omits the flying droplets.
  const stillPool = new THREE.Vector3(0, 0, -10);
  const poolHit = { get value() { return settings.motion ? stillPool : ripple.value; } };
  function initDrops(group) {
    dropMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),
      new THREE.MeshBasicMaterial({ color: 0xcafaff, transparent: true, opacity: 0.84, depthWrite: false }), DROPS);
    dropMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    dropMesh.frustumCulled = false; dropMesh.count = 0;
    group.add(dropMesh);
  }
  function splash(point, speed) {
    if (!dropMesh) return;
    splashes++;
    const n = Math.min(60, Math.round(12 + speed * 4));
    const particles = new Float32Array(n * 4);
    const r = seededRandom('fountain:'+bursts.length);
    for (let k = 0; k < particles.length; k += 4) {
      const a = r() * Math.PI * 2, out = (.6 + 1.6*r()) * (.6 + speed*.08);
      particles[k] = Math.cos(a) * out;
      particles[k + 1] = (2.2 + 2.3*r()) * (.7 + speed*.05);
      particles[k + 2] = Math.sin(a) * out;
      particles[k + 3] = .03 + r()*.04;
    }
    bursts.push({ t: G.simT, x: point.x, z: point.z, particles });
    // the recorded splash, louder for a faster hit; the synth stands in until it has loaded
    if (AU.ctx && !SFX.play('splash', { gain: clamp(0.45 + speed * 0.05, 0.45, 1), vary: 0.08 })) { AU.burst('lowpass', 900, 0.5, 0.45, 0.3); AU.burst('bandpass', 2400, 0.8, 0.25, 0.25); }
  }
  function onBelt(t) { return Math.abs(t.x) < MALL_HALF && t.z > MALL_RUN_START && t.z < MALL_RUN_FLAT && t.y - mallRunY(t.z) < 0.8; }
  function push(b, h) {
    const t = b.translation();
    if (!onBelt(t)) return;
    const dz = 0.2, dy = mallRunY(t.z + dz) - mallRunY(t.z - dz);
    const len = Math.hypot(2 * dz, dy), tz = (2 * dz) / len, ty = dy / len;
    const v = b.linvel(), along = v.z * tz + v.y * ty;
    if (along >= BELT_MAX) return;
    const j = BELT_ACC * h * b.mass();
    b.applyImpulse({ x: 0, y: ty * j, z: tz * j }, true);
  }
  function step(h = 1 / 120) {
    Glass.step(h);
    if (!belt || Replay.active || !RUN) return;
    if (cartBody) push(cartBody, h);
    if (!G.riderAttached) for (const k of ORDER) push(RB[k], h);
  }
  // the treads are a pure function of sim time, so replays and ghosts see the same steps
  function placeTreads(mesh, x, half, dir, time) {
    if (!mesh) return;
    const n = mesh.count, span = MALL_RUN_FLAT - MALL_RUN_START, off = ((time * TREAD_SPEED * dir) % TREAD_GAP + TREAD_GAP) % TREAD_GAP;
    for (let i = 0; i < n; i++) {
      const z = MALL_RUN_START + ((i * TREAD_GAP + off) % span), y = dir > 0 ? mallRunY(z) : upRunY(z);
      const ang = Math.atan2(-((dir > 0 ? mallRunY(z + 0.1) : upRunY(z + 0.1)) - y), 0.1);
      _q.setFromEuler(_e.set(ang, 0, 0));
      _m.compose(_p.set(x, y + 0.012, z), _q, _s.set(half * 2 - 0.12, 1, 1)); mesh.setMatrixAt(i, _m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  function update(dt) {
    Glass.update();
    // now and then the mall's speakers chime, and after every other chime (the first included) the PA speaks
    if ((chimeIn -= Math.min(dt, 0.1)) <= 0) {
      chimeIn = rand(30, 48);
      if (SFX.play('mall_chime', { gain: 0.3, vary: 0 }) && chimes++ % 2 === 0) paIn = 1.8;
    }
    if (paIn > 0 && (paIn -= Math.min(dt, 0.1)) <= 0) SFX.announce();
    flowWater(dt);
  }
  function flowWater(dt) {
    flow += Math.min(dt, 0.1);
    animate(G.simT, bursts, flow);
  }
  // a replay passes only its sim time, so scrubbing moves the streams and ripples with the slider
  function animate(t, events = bursts, water = t) {
    // Skip both instance uploads when the clock is still.
    if (t !== lastTreadTime) {
      placeTreads(treads, 0, MALL_HALF, 1, t);
      placeTreads(upTreads, MALL_UP_X, MALL_UP_HALF, -1, t);
      lastTreadTime = t;
    }
    clock.value = settings.motion ? 0 : water;
    if (!dropMesh) return;
    let count = 0;
    const F = MALL_FOUNTAIN;
    ripple.value.z = -10;
    for (const b of events) {
      const age = t - b.t;
      if (age < 0 || age > 2.5) continue;
      ripple.value.set(b.x, b.z, age);
      if (settings.motion) continue;
      const a = b.particles;
      for (let i = 0; i < a.length && count < DROPS; i += 4) {
        const h = 0.05 + age * (a[i + 1] - 4.9 * age);
        if (h <= 0) continue;
        _p.set(b.x + age * a[i], F.water + h, b.z + age * a[i + 2]);
        const r = a[i + 3];
        // Stretch the droplets into the actual tangent on the way up
        // and on the way back down, turning round at the crown.
        _s.set(a[i], a[i+1] - 9.8*age, a[i+2]);
        const stretch = clamp(.9 + _s.length()*.19, 1, 2.5);
        _q.setFromUnitVectors(up, _s.normalize());
        _m.compose(_p, _q, _s.set(r, r*stretch, r));
        dropMesh.setMatrixAt(count++, _m);
      }
    }
    dropMesh.count = count;
    if (count) dropMesh.instanceMatrix.needsUpdate = true;
  }
  function hit(surf, speed, point) {
    if (surf === MALL_SURF.fountain && point && speed > 1.2 && G.simT - splashT > 0.25) { splashT = G.simT; splash(point, speed); }
  }
  // arriving at the mall: the speakers chime a few seconds in, and that first chime is announced
  function enter() { chimeIn = 8; chimes = 0; paIn = 0; }
  function reset() { splashT = -Infinity; bursts = []; flow = 0; animate(0); Glass.reset(); }
  return {
    step, update, flowWater, hit, reset, splash, enter,
    setTreads(down, up) { treads = down; upTreads = up; }, initDrops, clock, ripple, poolHit, animate, get bursts() { return bursts; },
    get belt() { return belt; }, set belt(on) { belt = !!on; }, treadSpeed: TREAD_SPEED,
    get splashes() { return splashes; }, set splashes(n) { splashes = n; },
  };
})();
// the up-escalator rises toward the upper floor along the same line, offset to one side
function upRunY(z) { return mallRunY(z) - 0.0; }

function buildMall() {
  const tileTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const v = 194 + ((i * 7 + j * 3) % 5) * 5; g.fillStyle = `rgb(${v},${v - 8},${v - 20})`; g.fillRect(i * 64, j * 64, 64, 64);
    }
    // Dark corner keys punctuate the terrazzo instead of a blank grid.
    g.fillStyle = '#b9b0a0'; for (let i = 0; i <= 4; i++) { g.fillRect(i * 64 - 1, 0, 2, 256); g.fillRect(0, i * 64 - 1, 256, 2); }
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      g.save(); g.translate(64 + i * 128, 64 + j * 128); g.rotate(Math.PI / 4);
      g.fillStyle = '#317777'; g.fillRect(-6, -6, 12, 12);
      g.fillStyle = '#e9bd74'; g.fillRect(-2, -2, 4, 4); g.restore();
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAXANI;
    return t;
  })();
  // tile: a standard material (a faint clearcoat cost a second specular pass over the whole floor, which fills most of
  // a phone screen, for a sheen the base lobe already gives)
  const tile = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tileTex, roughnessMap: PBR.polishedTile, bumpMap: PBR.polishedTile, bumpScale: 0.015, roughness: 0.72, metalness: 0, envMapIntensity: 0.95 });
  const plaster = std(0xe9e2d6, 0.9), plasterWarm = std(0xd8c7ad, 0.9), trim = std(0x3b3f47, 0.5, 0.4);
  const steel = std(0xc8ced6, 0.35, 0.9), darkSteel = std(0x2b2f36, 0.45, 0.6), treadMat = std(0x30343a, 0.6, 0.5);
  const stone = std(0xf6e4cc, 0.55), water = mallWater();
  const gold = std(0xe6b450, 0.3, 0.9), wood = std(0xb0794a, 0.6), red = std(0xd23a3a, 0.5), teal = std(0x2fb7a6, 0.55), cream = std(0xf4efe4, 0.7);
  // The distant curtain wall and skylight just tint the city. Reserve reflections for nearby glass.
  const roofGlass = new THREE.MeshBasicMaterial({ color: 0xa4d7fb, transparent: true, opacity: 0.16, depthWrite: false });
  const railGlass = new THREE.MeshStandardMaterial({ color: 0xd6f0ff, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.22, depthWrite: false, envMapIntensity: 1.4, side: THREE.DoubleSide, forceSinglePass: true });
  const leaf = std(0x259f6b, 0.8, 0, { side: THREE.DoubleSide });
  const box = (x, y, z, w, h, d, mat, options) => addStatic(xf(propBox(w, h, d), x, y, z), mat, options);
  const text = (label, color, w, h, font, bg) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    g.fillStyle = color; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    const wide = g.measureText(label).width;
    if (wide > w * 0.92) g.font = font.replace(/(\d+(?:\.\d+)?)px/, (_, px) => `${Math.floor(px * w * 0.92 / wide)}px`);
    if (bg) {
      g.strokeStyle = '#fff8deae'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16);
      g.shadowColor = '#2c071d88'; g.shadowOffsetY = 4;
    }
    // Fit in both directions, including short words on wide shop fascias.
    const px = parseFloat(g.font.match(/([0-9.]+)px/)?.[1]);
    if (px > h * 0.77) g.font = font.replace(/([0-9.]+)px/, Math.floor(h * 0.77) + 'px');
    g.fillText(label, w / 2, h / 2 + 4, w * 0.9);
    c.dataset.label = label; c.dataset.fit = String(g.measureText(label).width / w);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAXANI;
    return std(0xffffff, 0.7, 0, { map: t, ...INK_DEPTH, transparent: !bg, alphaTest: bg ? 0 : 0.35, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.2 });
  };
  const sign = (label, x, y, z, w, h, color, bg, ry, font = 'bold 92px sans-serif') => {
    const m = text(label, color, 1024, Math.round(1024 * h / w), font, bg); Lighting.register(m);
    addStatic(xf(new THREE.PlaneGeometry(w, h), x, y, z, 0, ry, 0), m, { cast: false });
  };
  // lit shop glazing: a drawn interior (shelves of stock behind window bars) that glows more as the light goes
  const shopInterior = v => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d'), tints = [['#73443a', '#292236'], ['#28556a', '#192039'], ['#6c354f', '#281930']][v];
    const grad = g.createLinearGradient(0, 0, 0, 256); grad.addColorStop(0, tints[0]); grad.addColorStop(1, tints[1]);
    g.fillStyle = grad; g.fillRect(0, 0, 512, 256);
    const stock = ['#d23a3a', '#2f7bd8', '#ffd23f', '#2fb7a6', '#c84f9a', '#6a5acd', '#f08a3c', '#ffffff'];
    let r = 7 + v * 13; const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 6; i++) {
      const x = 45 + 85 * i;
      const lamp = g.createRadialGradient(x, 14, 1, x, 47, 96);
      lamp.addColorStop(0, '#fff5bd'); lamp.addColorStop(1, '#ffcb7600');
      g.fillStyle = lamp; g.fillRect(x - 95, 0, 190, 145);
      g.fillStyle = '#fffbcd'; g.fillRect(x - 25, 9, 50, 6);
    }
    for (const y of [85, 147, 210]) {
      g.fillStyle = '#241931'; g.fillRect(0, y, 512, 10); g.fillStyle = '#e7ac6e'; g.fillRect(0, y, 512, 3);
      for (let x = 6; x < 500;) { const w = 10 + rnd() * 22, h = 18 + rnd() * 34; g.fillStyle = stock[Math.floor(rnd() * stock.length)]; g.fillRect(x, y - h, w, h);
        g.fillStyle = '#11092477'; g.fillRect(x, y - h, w * 0.22, h);
        g.fillStyle = '#fffee6b0'; g.fillRect(x + w * 0.32, y - h + 5, w * 0.59, 4);
        x += w + 3 + rnd() * 6; }
    }
    // Recessed center doors, brass pulls and a diagonal reflection on the plate glass.
    g.fillStyle = '#1a2033ce'; g.fillRect(170, 0, 172, 256);
    g.fillStyle = '#0e1224'; g.fillRect(252, 0, 8, 256);
    g.fillStyle = '#fcc778'; for (const x of [238, 268]) g.fillRect(x, 115, 5, 48);
    g.fillStyle = '#d6f4ff26'; g.transform(1,0,-0.52,1,0,0);
    for (const x of [100, 402]) { g.fillRect(x, 0, 50, 256); g.fillRect(x + 58, 0, 14, 256); }
    g.setTransform(1,0,0,1,0,0);
    g.fillStyle = '#2b2f36'; for (const x of [0, 170, 340, 506]) g.fillRect(x, 0, 6, 256); g.fillRect(0, 250, 512, 6);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAXANI;
    const m = std(0xffffff, 0.2, 0, { map: t, emissive: 0xffffff, emissiveMap: t }); m.userData.mallShop = true;
    return Lighting.register(m);
  };
  const shopVariants = [0, 1, 2].map(shopInterior);
  let shopN = 0; const shopGlow = () => shopVariants[shopN++ % 3];

  // ---- lower court floor, walls and the upper floor ----
  box(0, -0.25, 1, MALL_WALL_X * 2, 0.5, MALL_END_Z * 2 - 2 + 2, tile, { uv: 0.25, cast: false });
  staticBox(0, -0.25, 1, MALL_WALL_X, 0.25, MALL_END_Z, MALL_SURF.tile);
  for (const s of [-1, 1]) {
    box(s * (MALL_WALL_X + 0.2), MALL_ROOF_Y / 2, 1, 0.4, MALL_ROOF_Y, MALL_END_Z * 2, plaster, { uv: 0.3 });
    staticBox(s * (MALL_WALL_X + 0.2), MALL_ROOF_Y / 2, 1, 0.2, MALL_ROOF_Y / 2, MALL_END_Z, MALL_SURF.wall);
  }
  box(0, MALL_ROOF_Y / 2, MALL_DECK_START - 0.2, MALL_WALL_X * 2 + 0.8, MALL_ROOF_Y, 0.4, plaster);
  staticBox(0, MALL_ROOF_Y / 2, MALL_DECK_START - 0.2, MALL_WALL_X, MALL_ROOF_Y / 2, 0.2, MALL_SURF.wall);
  // upper floor slab at the start end
  const deckLen = MALL_RUN_START - MALL_DECK_START, deckMid = MALL_DECK_START + deckLen / 2;
  box(0, MALL_TOP - 0.25, deckMid, MALL_WALL_X * 2, 0.5, deckLen, tile, { uv: 0.25 });
  staticBox(0, MALL_TOP - 0.25, deckMid, MALL_WALL_X, 0.25, deckLen / 2, MALL_SURF.deck);
  box(0, (MALL_TOP - 0.5) / 2, deckMid, MALL_WALL_X * 2, MALL_TOP - 0.5, deckLen, plasterWarm, { uv: 0.3, cast: false });   // the shops under it
  staticBox(0, (MALL_TOP - 0.5) / 2, deckMid, MALL_WALL_X, (MALL_TOP - 0.5) / 2, deckLen / 2, MALL_SURF.wall);
  // the upper floor's edge: steel rail and glass either side of the escalator mouth
  for (const s of [-1, 1]) {
    const x0 = MALL_HALF + 0.3, x1 = MALL_WALL_X, w = x1 - x0, cx = s * (x0 + w / 2);
    box(cx, MALL_TOP + 1.02, MALL_RUN_START + 0.05, w, 0.08, 0.1, steel);
    addStatic(xf(new THREE.PlaneGeometry(w, 0.9), cx, MALL_TOP + 0.5, MALL_RUN_START + 0.05), railGlass, { cast: false, receive: false });
    staticBox(cx, MALL_TOP + 0.55, MALL_RUN_START + 0.05, w / 2, 0.55, 0.05, MALL_SURF.rail);
  }
  // balconies down both sides, on columns, with glass balustrades (scenery: out of reach of a normal run)
  const balLen = MALL_WINDOW_Z - MALL_RUN_START, balMid = MALL_RUN_START + balLen / 2, balW = MALL_WALL_X - MALL_BALCONY_X;
  for (const s of [-1, 1]) {
    const cx = s * (MALL_BALCONY_X + balW / 2);
    box(cx, MALL_TOP - 0.2, balMid, balW, 0.4, balLen, tile, { uv: 0.25 });
    box(s * (MALL_BALCONY_X + 0.05), MALL_TOP - 0.55, balMid, 0.1, 0.3, balLen, trim, { cast: false });
    staticBox(cx, MALL_TOP - 0.2, balMid, balW / 2, 0.2, balLen / 2, MALL_SURF.deck);
    box(s * MALL_BALCONY_X, MALL_TOP + 1.02, balMid, 0.08, 0.08, balLen, steel);
    addStatic(xf(new THREE.PlaneGeometry(balLen, 0.9), s * MALL_BALCONY_X, MALL_TOP + 0.5, balMid, 0, Math.PI / 2, 0), railGlass, { cast: false, receive: false });
    staticBox(s * MALL_BALCONY_X, MALL_TOP + 0.55, balMid, 0.05, 0.55, balLen / 2, MALL_SURF.rail);
    for (let z = MALL_RUN_START + 4; z < MALL_WINDOW_Z; z += 8) {
      addStatic(xf(new THREE.CylinderGeometry(0.28, 0.28, MALL_TOP - 0.4, 16), s * (MALL_BALCONY_X + 0.3), (MALL_TOP - 0.4) / 2, z), cream);
      staticCyl(s * (MALL_BALCONY_X + 0.3), (MALL_TOP - 0.4) / 2, z, (MALL_TOP - 0.4) / 2, 0.28, MALL_SURF.column);
    }
  }

  // ---- shopfronts: lower level under the balconies and upper level behind them ----
  const SHOPS = [
    ['SOCK EXCHANGE', '#ffffff', '#2f7bd8'], ['PILLOW TALK', '#ffffff', '#c84f9a'], ['SHOE-NAMI', '#111111', '#ffd23f'], ['GADGET GARAGE', '#ffffff', '#3b3f47'],
    ['BIG & TALL & FALL', '#ffffff', '#d23a3a'], ['CANDLE CANYON', '#3b2a12', '#ffb347'], ['TOY TOWER', '#ffffff', '#2fb7a6'], ['BLINDS & BEYOND', '#ffffff', '#6a5acd'],
    ['TAPE DECK', '#fbe488', '#314372'], ['SECOND WIND', '#ffffff', '#056665'],
    ['CRASH RECORDS', '#fff7db', '#a12c56'], ['DISCOUNT DEN', '#fffad0', '#a44127'],
  ];
  let si = 0;
  for (const s of [-1, 1]) for (const level of [0, 1]) for (let i = 0; i < 3; i++) {
    const z = MALL_RUN_START + 6 + i * 16 + (s > 0 ? 3 : 0) - (level ? 2 : 0), y0 = level ? MALL_TOP : 0, h = level ? 3.6 : 4.6, fx = s * (MALL_WALL_X - 0.02);
    if (!level && z > MALL_WINDOW_Z - 3) continue;
    addStatic(xf(new THREE.PlaneGeometry(9, h - 1.2), fx, y0 + (h - 1.2) / 2 + 0.05, z, 0, -s * Math.PI / 2, 0), shopGlow(), { cast: false });
    box(fx - s * 0.1, y0 + h - 0.6, z, 0.2, 1.2, 9.6, trim, { cast: false });
    if (si < SHOPS.length) {
      const [label, fg, bg] = SHOPS[si++];
      sign(label, fx - s * 0.22, y0 + h - 0.6, z, 6.2, 0.8, fg, bg, -s * Math.PI / 2, 'bold 96px sans-serif');
    }
  }

  // upper-floor shops around the start, where the title shot looks: both side walls and the back wall
  const START_SHOPS = [['PRETZEL PALACE EXPRESS', '#ffffff', '#d23a3a', -1, -27], ['LAMP LAND', '#111111', '#ffd23f', 1, -27]];
  for (const [label, fg, bg, s, z] of START_SHOPS) {
    const fx = s * (MALL_WALL_X - 0.02);
    addStatic(xf(new THREE.PlaneGeometry(9, 2.6), fx, MALL_TOP + 1.35, z, 0, -s * Math.PI / 2, 0), shopGlow(), { cast: false });
    box(fx - s * 0.1, MALL_TOP + 3.3, z, 0.2, 1.2, 9.6, trim, { cast: false });
    sign(label, fx - s * 0.22, MALL_TOP + 3.3, z, 6.6, 0.8, fg, bg, -s * Math.PI / 2, 'bold 96px sans-serif');
  }
  for (const x of [-7, 7]) {
    addStatic(xf(new THREE.PlaneGeometry(8, 2.6), x, MALL_TOP + 1.35, MALL_DECK_START + 0.02), shopGlow(), { cast: false });
    box(x, MALL_TOP + 3.3, MALL_DECK_START + 0.1, 8.6, 1.2, 0.2, trim, { cast: false });
  }
  sign('TOTALLY TEAS', -7, MALL_TOP + 3.3, MALL_DECK_START + 0.22, 6, 0.8, '#ffffff', '#2fb7a6', 0, 'bold 96px sans-serif');
  sign('MATTRESS MART', 7, MALL_TOP + 3.3, MALL_DECK_START + 0.22, 6, 0.8, '#ffffff', '#6a5acd', 0, 'bold 96px sans-serif');
  sign('FINAL SALE · EVERYTHING MUST GO', 0, MALL_TOP + 4.6, MALL_DECK_START + 0.22, 8, 0.9, '#ffffff', '#d23a3a', 0, 'bold 96px sans-serif');

  // ---- the down-escalator: deck, moving treads, skirts and handrails ----
  parkSurface(-MALL_HALF, MALL_HALF, MALL_RUN_START - 0.4, MALL_LIP, 4, 48, (x, z) => mallRunY(z), std(0x8d939b, 0.5, 0.6), MALL_SURF.escalator);
  for (const s of [-1, 1]) {
    const shape = new THREE.Shape(); shape.moveTo(MALL_RUN_START, 0);
    for (let i = 0; i <= 40; i++) { const z = lerp(MALL_RUN_START, MALL_LIP, i / 40); shape.lineTo(z, mallRunY(z) + 0.12); }
    shape.lineTo(MALL_LIP, 0); shape.closePath();
    addStatic(xf(new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: false }), s * (MALL_HALF + 0.1) + 0.1, 0, 0, 0, -Math.PI / 2, 0), darkSteel, { uv: 0.3 });
  }
  // core under the deck, and the kicker face just past the lip
  for (let i = 0; i < 8; i++) {
    const z0 = lerp(MALL_RUN_START, MALL_LIP, i / 8), z1 = lerp(MALL_RUN_START, MALL_LIP, (i + 1) / 8), y = Math.min(mallRunY(z0), mallRunY(z1)) - 0.1;
    staticBox(0, y / 2, (z0 + z1) / 2, MALL_HALF + 0.2, y / 2, (z1 - z0) / 2, MALL_SURF.skirt);
  }
  staticBox(0, MALL_LIP_Y / 2 - 0.2, MALL_LIP + 0.15, MALL_HALF, MALL_LIP_Y / 2 - 0.2, 0.15, MALL_SURF.escalator);
  box(0, MALL_LIP_Y / 2 - 0.1, MALL_LIP + 0.12, MALL_HALF * 2 + 0.4, MALL_LIP_Y - 0.2, 0.24, darkSteel);
  sign('FINAL SALE', 0, 1.05, MALL_LIP + 0.25, 4.4, 0.9, '#ffffff', '#d23a3a', 0);
  // handrails along the slope, in short segments; their colliders sit at the rail only, so the glass below can break
  for (let i = 0; i < 14; i++) {
    const z0 = lerp(MALL_RUN_START - 0.4, MALL_LIP, i / 14), z1 = lerp(MALL_RUN_START - 0.4, MALL_LIP, (i + 1) / 14);
    const y0 = mallRunY(z0), y1 = mallRunY(z1), len = Math.hypot(z1 - z0, y1 - y0), ang = Math.atan2(-(y1 - y0), z1 - z0);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(ang, 0, 0)), rot = { x: q.x, y: q.y, z: q.z, w: q.w };
    for (const s of [-1, 1]) {
      const x = s * (MALL_HALF + 0.1), ym = (y0 + y1) / 2 + 1.05, zm = (z0 + z1) / 2;
      addStatic(xf(new THREE.BoxGeometry(0.12, 0.09, len + 0.02), x, ym, zm, ang), MAT.black);
      staticBox(x, ym, zm, 0.06, 0.06, len / 2, MALL_SURF.rail, rot);
    }
  }
  // breakable glass under the handrails: five panes a side, following the slope (the last ones over the kicker)
  const PANE_Z = [MALL_RUN_START - 0.2, -17.6, -13.3, -9.0, -4.7, MALL_LIP - 0.1];
  for (const [s, tag] of [[-1, 'L'], [1, 'R']]) for (let i = 0; i < 5; i++) {
    const z0 = PANE_Z[i] + 0.06, z1 = PANE_Z[i + 1] - 0.06, y0 = mallRunY(z0), y1 = mallRunY(z1);
    const len = Math.hypot(z1 - z0, y1 - y0), rz = Math.atan2(y0 - y1, z1 - z0);
    Glass.pane({ key: `esc-${tag}${i}`, x: s * (MALL_HALF + 0.1), y: (y0 + y1) / 2 + 0.56, z: (z0 + z1) / 2, w: len, h: 0.84, ry: Math.PI / 2, rz });
  }

  // moving treads: thin dark strips, one instanced mesh per escalator
  const treadGeo = new THREE.BoxGeometry(1, 0.015, 0.05);
  const down = new THREE.InstancedMesh(treadGeo, treadMat, Math.floor((MALL_RUN_FLAT - MALL_RUN_START) / 0.42));
  const up = new THREE.InstancedMesh(treadGeo, treadMat, Math.floor((MALL_RUN_FLAT - MALL_RUN_START) / 0.42));
  for (const m of [down, up]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; courseGroup.add(m); }
  Mall.setTreads(down, up);
  // the up-escalator alongside: a solid sloped body with its own rails (scenery the camera can see)
  parkSurface(MALL_UP_X - MALL_UP_HALF, MALL_UP_X + MALL_UP_HALF, MALL_RUN_START - 0.4, MALL_RUN_FLAT + 0.6, 2, 24, (x, z) => upRunY(z), std(0x8d939b, 0.5, 0.6), MALL_SURF.escalator);
  {
    const shape = new THREE.Shape(), z1 = MALL_RUN_FLAT + 0.6, depth = MALL_UP_HALF * 2 + 0.3;
    shape.moveTo(MALL_RUN_START - 0.4, 0);
    for (let i = 0; i <= 30; i++) { const z = lerp(MALL_RUN_START - 0.4, z1, i / 30); shape.lineTo(z, upRunY(z) - 0.02); }
    shape.lineTo(z1, 0); shape.closePath();
    addStatic(xf(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), MALL_UP_X + depth / 2, 0, 0, 0, -Math.PI / 2, 0), darkSteel, { uv: 0.3 });
  }
  for (let i = 0; i < 6; i++) {
    const z0 = lerp(MALL_RUN_START, MALL_RUN_FLAT, i / 6), z1 = lerp(MALL_RUN_START, MALL_RUN_FLAT, (i + 1) / 6), y = Math.min(upRunY(z0), upRunY(z1)) - 0.1;
    staticBox(MALL_UP_X, y / 2, (z0 + z1) / 2, MALL_UP_HALF + 0.15, y / 2, (z1 - z0) / 2, MALL_SURF.skirt);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const z0 = lerp(MALL_RUN_START, MALL_RUN_FLAT, i / 6), z1 = lerp(MALL_RUN_START, MALL_RUN_FLAT, (i + 1) / 6);
    const y0 = upRunY(z0), y1 = upRunY(z1), len = Math.hypot(z1 - z0, y1 - y0), ang = Math.atan2(-(y1 - y0), z1 - z0);
    const x = MALL_UP_X + s * (MALL_UP_HALF + 0.1);
    addStatic(xf(new THREE.BoxGeometry(0.1, 0.08, len + 0.02), x, (y0 + y1) / 2 + 1.0, (z0 + z1) / 2, ang), MAT.black);
    addStatic(xf(new THREE.PlaneGeometry(len, 0.85), x, (y0 + y1) / 2 + 0.55, (z0 + z1) / 2, ang, Math.PI / 2, 0), railGlass, { cast: false, receive: false });
  }
  for (const side of [-1, 1]) {
    const x = side * (MALL_HALF + 1.77);
    box(x, MALL_TOP + 2.55, MALL_RUN_START - 0.2, 3, 0.64, 0.12, darkSteel, { cast: false });
    sign(side > 0 ? 'FOOD COURT  →' : '←  LEVEL 1', x, MALL_TOP + 2.55, MALL_RUN_START - 0.28, 2.92, 0.56, '#fff7cb', '#123848', Math.PI, 'bold 111px sans-serif');
  }
  for (const s of [-1, 1]) box(s * (MALL_HALF + 0.3), MALL_TOP + 1.4, MALL_RUN_START - 0.2, 0.18, 2.8, 0.18, darkSteel);
  box(0, MALL_TOP + 2.85, MALL_RUN_START - 0.2, MALL_HALF * 2 + 0.8, 0.2, 0.2, darkSteel);

  // ---- the fountain ----
  const F = MALL_FOUNTAIN;
  addStatic(xf(new THREE.CylinderGeometry(F.r - 0.15, F.r - 0.15, 0.04, 48), F.x, F.water, F.z), water, { cast: false });
  addStatic(xf(new THREE.CylinderGeometry(F.r - 0.15, F.r - 0.15, F.water - 0.05, 48), F.x, (F.water - 0.05) / 2, F.z), std(0x2c6f86, 0.6), { cast: false });
  { const d = RAPIER.ColliderDesc.cylinder(F.water / 2, F.r - 0.25).setTranslation(F.x, F.water / 2, F.z).setFriction(0.5); STATIC.push({ desc: d, surf: MALL_SURF.fountain }); }
  addStatic(xf(new THREE.TorusGeometry(F.r, 0.22, 10, 48).rotateX(Math.PI / 2).scale(1, 2.4, 1), F.x, F.rim / 2, F.z), stone);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a, 0));
    STATIC.push({ desc: RAPIER.ColliderDesc.cuboid(0.24, F.rim / 2, 0.72).setTranslation(F.x + Math.cos(a) * F.r, F.rim / 2, F.z + Math.sin(a) * F.r).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }).setFriction(0.8), surf: MALL_SURF.rim });
  }
  addStatic(xf(new THREE.CylinderGeometry(0.32, 0.42, 0.7, 16), F.x, 0.35, F.z), stone);
  staticCyl(F.x, 0.35, F.z, 0.35, 0.38, MALL_SURF.jet);
  mallJets(F);
  for (let i = 0; i < 14; i++) {
    const a = layoutRange(0, Math.PI * 2), r = layoutRange(0.7, F.r - 0.5);
    addStatic(xf(new THREE.CylinderGeometry(0.06, 0.06, 0.01, 10), F.x + Math.cos(a) * r, F.water - 0.02, F.z + Math.sin(a) * r), gold, { cast: false });
  }
  sign('MAKE A WISH', F.x, 0.32, F.z - F.r - 0.25, 1.8, 0.3, '#ffffff', '#2b6f86', Math.PI, 'bold 70px sans-serif');
  Mall.initDrops(courseGroup);

  // ---- planters and benches along the court ----
  for (const s of [-1, 1]) for (const z of [3.5, 18.5, 23.5]) {
    box(s * 7.6, 0.4, z, 1.6, 0.8, 2.6, plasterWarm);
    staticBox(s * 7.6, 0.4, z, 0.8, 0.4, 1.3, MALL_SURF.planter);
    for (let i = 0; i < 3; i++) addStatic(xf(blob(layoutRange(0.45, 0.65), 1, 0.25), s * 7.6 + layoutRange(-0.3, 0.3), 1.0, z - 0.8 + i * 0.8), leaf);
  }
  // One vertex-coloured draw per rigid prop. Parts retain their local transforms
  // and the whole group is still moved by its original physics body and replay node.
  const furniture = std(0xffffff, 0.59, 0, { vertexColors: true });
  function furnish(build) {
    return propMesh(group => {
      build(group);
      const parts = group.children.map(part => {
        part.updateMatrix();
        const g = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry;
        g.applyMatrix4(part.matrix);
        const color = part.material.color, colors = new Float32Array(g.attributes.position.count * 3);
        for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
        g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        return Look.bake(g);
      });
      group.clear();
      group.add(new THREE.Mesh(mergeGeometries(parts), furniture));
    });
  }

  for (const s of [-1, 1]) {
    const mesh = furnish(g => {
      const seat = new THREE.Mesh(propBox(0.6, 0.12, 2.2), wood); seat.position.y = 0.45; g.add(seat);
      const base = new THREE.Mesh(propBox(0.5, 0.44, 0.2), darkSteel); base.position.y = 0.22; g.add(base);
    });
    mesh.position.set(s * 6.2, 0, 8.5);
    staticBox(s * 6.2, 0.25, 8.5, 0.3, 0.25, 1.1, MALL_SURF.planter);
    STATIC.at(-1).fragile = { kind: 'bench', mesh, w: 2.2, h: 0.5, d: 0.6, ry: Math.PI / 2, color: 0xa86a40 };
  }

  // Clearance end caps, outside the food court seating and the set-dressing slots.
  const sale = { name: 'Clearance display', hard: 0.5 };
  for (const side of [-1, 1]) {
    const m = furnish(g => {
      const block = (x, y, z, w, h, d, mat) => {
        const item = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        item.position.set(x, y, z); g.add(item);
      };
      const trim = side > 0 ? red : teal;
      block(0, 0, 0.26, 1.26, 1.55, 0.07, trim);
      for (const edge of [-0.6, 0.6]) block(edge, -0.08, 0, 0.06, 1.39, 0.52, trim);
      for (let i = 0; i < 4; i++) {
        const y = i * 0.32 - 0.7;
        block(0, y, -0.03, 1.2, 0.06, 0.55, cream);
        for (let j = 0; j < 3; j++) {
          const x = (j - 1) * 0.37, tint = [teal, red, gold][(j + i) % 3];
          block(x, y + 0.14, -0.03, 0.33, 0.22, 0.38, tint);
          block(x, y + 0.2, -0.03, 0.336, 0.015, 0.386, cream);
          block(x, y + 0.107, -0.224, 0.135, 0.049, 0.012, cream);
        }
      }
      block(0, 0.615, 0.172, 1.16, 0.13, 0.13, gold);
    });
    addProp(m, V3(side * 4.12, 0.775, 20.1), side * 0.24,
      [{ d: () => RAPIER.ColliderDesc.cuboid(0.63, 0.775, 0.29), m: 10 }], sale);
    Object.assign(PROPS.at(-1), { fixed: true, arcadeOnly: true, fragile: { kind: 'display', w: 1.26, h: 1.55, d: 0.59, color: side > 0 ? 0xda234d : 0x169589 } });
  }

  // ---- the food court: light tables and chairs that scatter, and the pretzel kiosk ----
  const tableAt = [[-3.2, 16.6], [0.4, 18.0], [3.6, 16.4], [-1.6, 21.6], [2.2, 22.4]];
  for (const [x, z] of tableAt) {
    const m = furnish(g => {
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 24), cream); top.position.y = 0.38; g.add(top);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.72, 8), darkSteel); g.add(post);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.04, 16), darkSteel); foot.position.y = -0.35; g.add(foot);
      const tray = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.3), red); tray.position.set(0.1, 0.42, 0.05); tray.rotation.y = 0.4; g.add(tray);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.14, 10), std(0xffffff, 0.6)); cup.position.set(-0.2, 0.48, -0.12); g.add(cup);
    });
    addProp(m, V3(x, 0.37, z), layoutRange(0, 6), [
      { d: () => RAPIER.ColliderDesc.cylinder(0.025, 0.55).setTranslation(0, 0.38, 0), m: 6 },
      { d: () => RAPIER.ColliderDesc.cylinder(0.36, 0.05), m: 2 },
      { d: () => RAPIER.ColliderDesc.cylinder(0.02, 0.32).setTranslation(0, -0.35, 0), m: 6 },
    ], MALL_SURF.table);
    PROPS.at(-1).arcadeBreak = { kind: 'table', w: 1.1, h: .78, d: 1.1, color: 0xffefcc };
    for (let k = 0; k < 2; k++) {
      const a = layoutRange(0, Math.PI * 2), cx = x + Math.cos(a) * 0.9, cz = z + Math.sin(a) * 0.9;
      const c = furnish(g => {
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.42), k ? teal : red); seat.position.y = 0.02; g.add(seat);
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.04), k ? teal : red); back.position.set(0, 0.24, -0.2); g.add(back);
        for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.44, 6), darkSteel); l.position.set(lx, -0.22, lz); g.add(l); }
      });
      addProp(c, V3(cx, 0.44, cz), -a + Math.PI / 2, [
        { d: () => RAPIER.ColliderDesc.cuboid(0.21, 0.02, 0.21).setTranslation(0, 0.02, 0), m: 1.5 },
        { d: () => RAPIER.ColliderDesc.cuboid(0.21, 0.21, 0.02).setTranslation(0, 0.24, -0.2), m: 1 },
        { d: () => RAPIER.ColliderDesc.cuboid(0.2, 0.22, 0.2).setTranslation(0, -0.22, 0), m: 1.5 },
      ], MALL_SURF.chair);
      PROPS.at(-1).arcadeBreak = { kind: 'chair', w: .42, h: .88, d: .42, color: k ? 0x168083 : 0xda234d };
    }
  }
  // the kiosk: a counter with a striped awning; its glass sneeze guard comes from Glass
  const KX = -6.2, KZ = 19.5;
  box(KX - 0.4, 0.55, KZ, 1.6, 1.1, 2.6, wood); staticBox(KX - 0.4, 0.55, KZ, 0.8, 0.55, 1.3, MALL_SURF.kiosk);
  for (const dz of [-1.2, 1.2]) box(KX - 0.4, 1.7, KZ + dz, 0.12, 2.3, 0.12, darkSteel);
  box(KX - 0.4, 2.9, KZ, 2.0, 0.2, 3.0, red); box(KX - 0.4, 3.05, KZ, 1.8, 0.1, 2.8, cream);
  staticBox(KX - 0.4, 2.9, KZ, 1.0, 0.1, 1.5, MALL_SURF.kiosk);
  Glass.pane({ key: 'kiosk', x: KX + 0.32, y: 1.45, z: KZ, w: 2.4, h: 0.62, ry: Math.PI / 2, thick: 0.02 });
  sign('PRETZEL PALACE', KX + 0.62, 2.55, KZ, 2.6, 0.45, '#ffffff', '#d23a3a', Math.PI / 2, 'bold 80px sans-serif');
  for (let i = 0; i < 5; i++) addStatic(xf(new THREE.TorusGeometry(0.11, 0.04, 6, 14), KX - 0.15, 1.18, KZ - 0.9 + i * 0.45, Math.PI / 2, 0, 0), std(0xb5702c, 0.6), { cast: false });

  // ---- the far end: the shop with the big window, mannequins inside, glass above ----
  const W = MALL_WINDOW_Z, SH = MALL_SHOP_H, backZ = MALL_END_Z;
  box(0, SH + 0.2, (W + backZ) / 2, MALL_WALL_X * 2, 0.4, backZ - W, plaster);
  staticBox(0, SH + 0.2, (W + backZ) / 2, MALL_WALL_X, 0.2, (backZ - W) / 2, MALL_SURF.wall);
  box(0, SH / 2, backZ, MALL_WALL_X * 2, SH, 0.3, plasterWarm);
  staticBox(0, SH / 2, backZ, MALL_WALL_X, SH / 2, 0.15, MALL_SURF.wall);
  for (const s of [-1, 1]) {
    const w = MALL_WALL_X - MALL_WINDOW_HALF, cx = s * (MALL_WINDOW_HALF + w / 2);
    box(cx, SH / 2, W, w, SH, 0.4, plasterWarm);
    staticBox(cx, SH / 2, W, w / 2, SH / 2, 0.2, MALL_SURF.shopfront);
  }
  box(0, 3.9, W, MALL_WINDOW_HALF * 2, 1.2, 0.4, red);
  staticBox(0, 3.9, W, MALL_WINDOW_HALF, 0.6, 0.2, MALL_SURF.shopfront);
  sign('EVERYTHING MUST GO', 0, 3.9, W - 0.22, 9, 0.9, '#ffffff', null, Math.PI, 'bold 110px sans-serif');
  for (const x of [-MALL_WINDOW_HALF, -2, 2, MALL_WINDOW_HALF]) { box(x, 1.65, W, 0.14, 3.3, 0.16, darkSteel); staticBox(x, 1.65, W, 0.07, 1.65, 0.08, MALL_SURF.shopfront); }
  box(0, 0.06, W, MALL_WINDOW_HALF * 2, 0.12, 0.2, darkSteel);
  // the big window: three panes between the mullions
  for (let i = 0; i < 3; i++) Glass.pane({ key: `window-${i}`, x: -4 + i * 4, y: 1.71, z: W, w: 3.86, h: 3.18, thick: 0.04 });
  Glass.chunkPool(); Glass.initSpray();
  box(0, 0.01, (W + backZ) / 2, MALL_WINDOW_HALF * 2, 0.02, backZ - W - 0.3, std(0x8a4a3a, 0.8), { cast: false });   // shop carpet
  // A backlit display gives the mannequins a backdrop behind the breakable panes.
  for (const side of [-1, 1]) {
    addStatic(xf(new THREE.PlaneGeometry(5.95, 3.45), side * 3, 1.84, backZ - 0.18, 0, Math.PI), shopGlow(), { cast: false });
    const x = side * 9.8;
    for (const dy of [-1.52, 1.52]) box(x, 2.32 + dy, W - 0.25, 6.8, 0.14, 0.12, teal, { cast: false });
    sign(side > 0 ? '70% OFF' : 'LAST DAY', x, 2.32, W - 0.24, 5.65, 2.45, '#fff5c4', side > 0 ? '#c31956' : '#076860', Math.PI, 'bold 188px sans-serif');
  }
  const skin = std(0xeeeae4, 0.4), outfits = [red, teal, std(0xffd23f, 0.6), std(0x6a5acd, 0.6)];
  [[-3.6, 29.2], [-0.8, 29.8], [1.9, 29.0], [4.3, 29.6]].forEach(([x, z], i) => {
    const m = furnish(g => {
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.75, 4, 10), outfits[i]); body.position.y = 0.1; g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 9), skin); head.position.y = 0.78; g.add(head);
      for (const s of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.5, 3, 6), skin); arm.position.set(s * 0.27, 0.15, 0); arm.rotation.z = s * 0.25; g.add(arm); }
      for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.6, 3, 6), skin); leg.position.set(s * 0.1, -0.55, 0); g.add(leg); }
    });
    addProp(m, V3(x, 0.92, z), Math.PI + layoutRange(-0.3, 0.3), [{ d: () => RAPIER.ColliderDesc.capsule(0.6, 0.22), m: 14 }], MALL_SURF.mannequin);
  });
  // glass curtain wall above the shop (art only), and the skylight roof
  addStatic(xf(new THREE.PlaneGeometry(MALL_WALL_X * 2, MALL_ROOF_Y - SH - 0.4), 0, (MALL_ROOF_Y + SH + 0.4) / 2, backZ, 0, Math.PI, 0), roofGlass, { cast: false, receive: false });
  for (let x = -MALL_WALL_X; x <= MALL_WALL_X + 0.01; x += 4) box(x, (MALL_ROOF_Y + SH) / 2, backZ, 0.14, MALL_ROOF_Y - SH, 0.14, darkSteel, { cast: false });
  addStatic(xf(new THREE.PlaneGeometry(MALL_WALL_X * 2, MALL_END_Z - MALL_DECK_START), 0, MALL_ROOF_Y, (MALL_END_Z + MALL_DECK_START) / 2, Math.PI / 2, 0, 0), roofGlass, { cast: false, receive: false });
  for (let x = -MALL_WALL_X; x <= MALL_WALL_X + 0.01; x += 4) box(x, MALL_ROOF_Y, (MALL_END_Z + MALL_DECK_START) / 2, 0.16, 0.3, MALL_END_Z - MALL_DECK_START, darkSteel);
  for (let z = MALL_DECK_START; z <= MALL_END_Z + 0.01; z += 5) box(0, MALL_ROOF_Y - 0.1, z, MALL_WALL_X * 2, 0.22, 0.14, darkSteel);
  // banners hanging under the skylight
  const banner = (label, x, z, bg) => sign(label, x, MALL_ROOF_Y - 1.6, z, 3.2, 1.6, '#ffffff', bg, Math.PI, 'bold 120px sans-serif');
  banner('SALE', -5, 4, '#db2265'); banner('70% OFF', 5, 13, '#11767d'); banner('SALE', -4, 22, '#c84f9a');
  mallAtrium({ teal, gold, wood, leaf });
  // a city beyond the glass at the far end
  for (const [x, z, w, h, d, m] of [[-20, 60, 18, 26, 14, MAT.cityD], [6, 66, 22, 34, 14, MAT.cityB], [32, 58, 16, 22, 14, MAT.cityA]]) box(x, h / 2, z, w, h, d, m, { cast: false });
}

COURSES.mall = {
  id: 'mall', name: 'Final Sale Mall', start: V3(0, MALL_TOP, -29),
  lip: MALL_LIP, lipName: 'mezzanine edge', safetyLaunch: true, huckLift: [2.4, 0.4], bailLift: [0.9, 0.1], huckBack: 3.2, huckForward: 0.4, huckWidth: MALL_HALF * 2,
  // the crowd: two rows on the atrium floor, two along each upper-floor balcony
  crowdRows: [7.9, 8.85, MALL_BALCONY_X + 0.7, MALL_BALCONY_X + 1.65], crowdRise: MALL_TOP + 0.5,
  crowdAvoid: [3.5, 18.5, 23.5].flatMap(z => [-1, 1].map(s => ({ x0: s * 7.6 - 1.1, x1: s * 7.6 + 1.1, z0: z - 1.6, z1: z + 1.6 }))),   // the planters
  previewTarget: V3(0, 2.4, 6), previewYaw: 0.9, previewPitch: 0.34, previewDist: 24, rideRamps: true,
  bed: 'mall_amb',   // the background loop: escalator hum and far-off shoppers
  build: buildMall, groundAt: mallGroundAt, step: h => Mall.step(h),
  enter: () => Mall.enter(), reset: () => { Mall.reset(); }, update: dt => Mall.update(dt), onHit: (surf, speed, point) => Mall.hit(surf, speed, point),
};
