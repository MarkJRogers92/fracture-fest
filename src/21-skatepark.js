// Drainpipe skatepark. The same sampled surface drives the ramp art and its colliders.
const PARK_DECK = 3.65;
const PARK_LIP = -6;
const PARK_RUNOUT = 4;
const PARK_SOFT_EDGE = -1.65;
const PARK_BOWL_EDGE = 2.45;
const PARK_LEFT_EDGE = -7.6;
const PARK_RIGHT_EDGE = 8.6;
const PARK_RAMP = { name: 'Roll-in concrete', hard: 0.86, dust: true };
const PARK_TURF = { name: 'Green runoff', hard: 0.34, dust: true, grass: true };
const PARK_COURT = { name: 'Bowl floor', hard: 0.91, dust: true };
const PARK_RAIL = { name: 'Grind rail', hard: 1.18, metal: true };
const PARK_TIRE = { name: 'Loose tire', hard: 0.52 };

function parkEase(t) {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
}
function parkRollIn(x, z) {
  const length = lerp(10, 7.7, parkEase((x + 3.6) / 4.7));
  return PARK_DECK * (1 - parkEase((z - PARK_LIP) / length));
}
function parkReturnBank(z) {
  return 1.85 * parkEase((z - 20) / 7.4) * (1 - parkEase((z - 27.4) / 4.8));
}
function parkGroundAt(x, z) {
  if (x <= PARK_LEFT_EDGE || x >= PARK_RIGHT_EDGE) return 0;
  if (z >= -26 && z <= PARK_LIP) return PARK_DECK;
  if (z > PARK_LIP && z < PARK_RUNOUT && x < PARK_BOWL_EDGE) return parkRollIn(x, z);
  if (x > -1.4 && x < 7.2 && z > 20 && z < 32.2) return parkReturnBank(z);
  return 0;
}

function parkSurface(x0, x1, z0, z1, columns, rows, height, material, surface, painted = false) {
  const positions = [], indices = [], artUV = [];
  for (let r = 0; r <= rows; r++) {
    const z = lerp(z0, z1, r / rows);
    for (let c = 0; c <= columns; c++) {
      const x = lerp(x0, x1, c / columns);
      positions.push(x, height(x, z), z);
      if (painted) artUV.push(1 - c / columns, r / rows);
      if (c && r) {
        const d = r * (columns + 1) + c, b = d - columns - 1;
        indices.push(b - 1, d - 1, b, b, d - 1, d);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  if (painted) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(artUV, 2));
  addStatic(geometry, material, { cast: false, uv: painted ? 0 : 0.55 });
  const desc = RAPIER.ColliderDesc.trimesh(new Float32Array(positions), new Uint32Array(indices), RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES);
  STATIC.push({ desc: desc.setFriction(0.78), surf: surface });
}

function buildSkatepark() {
  const art = parkGraphics();
  const deck = std(0xbfbbbb, .92, 0, { map: TX.concrete, emissive: 0x544d72, emissiveIntensity: .62 });
  const walls = std(0x636679, 0.94, 0, { map: TX.concrete });
  const weatheredBrick = std(0xc39076, 0.94, 0, { map: TX.brick, emissive: 0x312423, emissiveIntensity: 0.4 });
  const fadedStucco = std(0xbdb3a0, 0.97, 0, { map: TX.concrete, emissive: 0x332a23, emissiveIntensity: 0.4 });
  const green = std(0x94bd80, 0.95, 0, { map: TX.grass, emissive: 0x237756, emissiveMap: TX.grass, emissiveIntensity: .68 });
  const navy = std(0x143938, 0.85);
  const mint = std(0x32c8ac, .7, 0, { emissive: 0x23efd5, emissiveIntensity: .69 });
  const melon = std(0xf25369, .67, 0, { emissive: 0xff3357, emissiveIntensity: .7 });
  const cream = std(0xffebb3, .65, 0, { emissive: 0xffe4ad, emissiveIntensity: .44 });
  const sunYellow = std(0xffc44b, .69, 0, { emissive: 0xffbd18, emissiveIntensity: .62 });
  const tire = std(0xffffff, .81, 0, { vertexColors: true, emissive: 0x1c1c24 });
  const galvanized = std(0x9aa6aa, 0.62, 0.22);
  const box = (x, y, z, w, h, d, mat, options) => addStatic(xf(propBox(w, h, d), x, y, z), mat, options);
  // The sloped concrete and bowl are structural surfaces. Only artwork
  // applied over another surface needs a depth bias.
  for (const m of [art.mural, art.bridge, art.trim, art.channel]) Object.assign(m, INK_DEPTH);
  const flat = (x, y, z, w, d, mat, angle = 0) => addStatic(xf(new THREE.PlaneGeometry(w, d), x, y, z, -Math.PI / 2, 0, angle), mat, { cast: false });
  const pipe = (a, b, radius, mat, surface) => {
    const { mid, len, q, desc } = capsuleBetween(a, b, radius);
    const mesh = new THREE.CylinderGeometry(radius, radius, len, 8).applyQuaternion(q).translate(mid.x, mid.y, mid.z);
    addStatic(mesh, mat);
    if (surface) STATIC.push({ desc: desc.setFriction(0.65), surf: surface });
  };
  // One banded tire profile shared across all fourteen dynamic bodies. Bake the
  // sidewall, shoulders and two whitewalls into vertex colours rather than drawing
  // separate metal hoops. The radius and width match the original collider.
  const rubber = lathe([[.17, -.086], [.24, -.105], [.26, -.105], [.28, -.105],
    [.32, -.088], [.33, -.055], [.33, .055], [.32, .088], [.28, .105],
    [.26, .105], [.24, .105], [.17, .086], [.17, -.086]], 20);
  const colors = new Float32Array(rubber.attributes.position.count * 3);
  for (let i = 0; i < colors.length / 3; i++) {
    const ring = i % 13;
    const value = ring === 2 || ring === 9 ? .86 : ring === 0 || ring >= 11 ? .008 : .042;
    colors.fill(value, i * 3, i * 3 + 3);
  }
  rubber.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const tread = (x, z, layer = 0) => {
    const r = .33, thickness = .21;
    const model = propMesh(g => {
      const band = new THREE.Mesh(rubber, tire);
      band.name = PARK_TIRE.name;
      g.add(band);
    });
    addProp(model, V3(x, thickness * (layer + 0.5) + 0.004, z), 0,
      [{ d: () => RAPIER.ColliderDesc.cylinder(thickness / 2, r), m: 6.3 }], PARK_TIRE);
  };

  const width = PARK_RIGHT_EDGE - PARK_LEFT_EDGE, middle = (PARK_LEFT_EDGE + PARK_RIGHT_EDGE) / 2;
  box(middle, PARK_DECK / 2, -16, width, PARK_DECK, 20, deck, { uv: 0.58 });
  staticBox(middle, PARK_DECK / 2, -16, width / 2, PARK_DECK / 2, 10, SURF.deck);
  box(0, -0.16, 10, 106, 0.3, 116, MAT.asphalt, { uv: 0.35, cast: false });
  const grassX = (PARK_LEFT_EDGE + PARK_SOFT_EDGE) / 2, grassW = PARK_SOFT_EDGE - PARK_LEFT_EDGE;
  box(grassX, -0.015, 10, grassW, 0.03, 72, green, { uv: 0.5, cast: false });
  staticBox(grassX, -0.4, 10, grassW / 2, 0.4, 36, PARK_TURF);
  staticBox((PARK_SOFT_EDGE + 55) / 2, -0.45, 10, (55 - PARK_SOFT_EDGE) / 2, 0.45, 59, PARK_COURT);
  staticBox((PARK_LEFT_EDGE - 55) / 2, -0.45, 10, (PARK_LEFT_EDGE + 55) / 2, 0.45, 59, PARK_COURT);
  flat(3.3, 0.005, 5.70, 9.9, 29.4, art.bowl, Math.PI);
  flat(-1.60, 0.013, 12, 0.06, 27, mint);
  flat(8.10, 0.013, 12, 0.07, 27, melon);

  parkSurface(PARK_LEFT_EDGE, PARK_SOFT_EDGE, PARK_LIP, 3.87, 12, 24, (x, z) => Math.max(0.018, parkRollIn(x, z)), green, PARK_TURF);
  parkSurface(PARK_SOFT_EDGE, PARK_BOWL_EDGE, PARK_LIP, 3.87, 14, 24, (x, z) => Math.max(0.018, parkRollIn(x, z)), art.drop, PARK_RAMP, true);
  parkSurface(-1.4, 7.2, 20.35, 31.95, 8, 22, (_x, z) => Math.max(0.018, parkReturnBank(z)), art.bank, PARK_RAMP, true);

  // The exposed end walls keep the sloped slab solid when approached from the side.
  function sidewall(edge, a, b, sign, height, surf) {
    const positions = [], indices = [], slices = Math.ceil((b - a) / 0.4);
    for (let step = 0; step <= slices; step++) {
      const z = lerp(a, b, step / slices);
      positions.push(edge, 0, z, edge, Math.max(0.018, height(edge, z)), z);
      if (step) {
        const i = step * 2;
        if (sign > 0) indices.push(i - 2, i - 1, i + 1, i - 2, i + 1, i);
        else indices.push(i - 2, i + 1, i - 1, i - 2, i, i + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    addStatic(geo, walls, { uv: 0.5 });
    const desc = RAPIER.ColliderDesc.trimesh(new Float32Array(positions), new Uint32Array(indices), RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES);
    STATIC.push({ desc, surf });
  }
  sidewall(PARK_LEFT_EDGE, PARK_LIP, 3.87, -1, parkRollIn, PARK_TURF);
  sidewall(PARK_BOWL_EDGE, PARK_LIP, 3.87, 1, parkRollIn, PARK_RAMP);
  for (const [edge, sign] of [[-1.4, -1], [7.2, 1]]) sidewall(edge, 20.35, 31.95, sign, (_x, z) => parkReturnBank(z), PARK_RAMP);

  // Paint the flat deck in the colors of the three riding lines.
  // Match the boundaries of the physical routes, including the lawn at the left.
  for (const [left, right, paint, words, color] of [
    [PARK_LEFT_EDGE, PARK_SOFT_EDGE, mint, 'RUNOUT', '#30e7d2'],
    [PARK_SOFT_EDGE, PARK_BOWL_EDGE, cream, 'BOWL', '#fff3c9'],
    [PARK_BOWL_EDGE, PARK_RIGHT_EDGE, melon, 'DROP', '#ff5163'],
  ]) {
    const x = (left + right) / 2, w = right - left;
    flat(x, PARK_DECK + .013, -8.80, w - .26, .35, paint);
    for (const side of [-1, 1]) flat(x + side * (w / 2 - .09), PARK_DECK + .012, -14.7, .094, 13.8, paint);
    // Keep letters between dashes along the default aim line.
    flat(x, PARK_DECK + .016, -10.585, 3.15, 1.05, art.lane(words, color), Math.PI);
    for (const side of [-1, 1]) {
      for (const z of [-13, -15, -17, -19]) {
        flat(x + side * (w / 2 - .42), PARK_DECK + .015, z, .5, .21, paint, -side * .64);
      }
    }
  }
  for (let x = PARK_BOWL_EDGE + 0.25; x < PARK_RIGHT_EDGE - 0.1; x += 0.62) {
    flat(x, PARK_DECK + 0.017, PARK_LIP - 0.25, 0.2, 0.44, melon, -0.5);
  }
  for (let z = -24; z < -7; z += 2.6) {
    for (const x of [PARK_LEFT_EDGE + 0.23, PARK_RIGHT_EDGE - 0.23]) {
      box(x, PARK_DECK + 0.33, z, 0.095, 0.66, 0.095, navy);
    }
  }
  for (const x of [PARK_LEFT_EDGE + 0.23, PARK_RIGHT_EDGE - 0.23]) {
    pipe(V3(x, PARK_DECK + 0.69, -25), V3(x, PARK_DECK + 0.69, -7.15), 0.049, mint, SURF.rail);
    box(x, PARK_DECK + 0.08, -16.05, 0.16, 0.16, 17.8, navy);
    staticBox(x, PARK_DECK + 0.08, -16.05, 0.08, 0.08, 8.9, SURF.rail);
  }
  // Stripe the exposed face below the high drop, away from the bank and deck.
  const wallCenter = (PARK_BOWL_EDGE + PARK_RIGHT_EDGE) / 2;
  addStatic(xf(new THREE.PlaneGeometry(5.84, .78), wallCenter, 2.81, PARK_LIP + .025), art.trim, { cast: false });
  box(wallCenter, 3.36, PARK_LIP + .045, 5.89, .07, .075, melon, { cast: false });
  // Sit the park against a flood channel and a road bridge so it reads as a real place.
  for (const x of [-19.2, -12.1, 12.2, 19.3]) {
    box(x, 3.65, -24.2, 0.98, 7.3, 1.07, walls, { uv: 0.4 });
    box(x, 6.78, -24.2, 1.42, 0.50, 1.15, walls);
    staticBox(x, 3.65, -24.2, 0.49, 3.65, 0.535, SURF.building);
  }
  box(0, 7.34, -24.55, 47, 0.78, 4.1, walls, { uv: 0.46 });
  box(0, 7.77, -22.7, 47, 0.19, 0.32, navy);
  box(0, 7.92, -23.02, 47, 0.09, 0.09, galvanized);
  box(0, 5.34, -23.06, 18.8, 3.25, .48, navy);
  addStatic(xf(new THREE.PlaneGeometry(13.7, 2.78), 0, 5.39, -22.78), art.bridge, { cast: false });
  for (const [y, material] of [[6.87, mint], [3.84, melon]]) box(0, y, -22.76, 18.8, .076, .09, material, { cast: false });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = side * (7.3 + i * .65);
      for (const sign of [-1, 1]) {
        addStatic(xf(new THREE.BoxGeometry(.18, 1, .1), x, 5.38 + sign * .41, -22.77, 0, 0, -sign * side * .52), [mint, cream, melon][i], { cast: false });
      }
    }
  }
  for (const x of [-16, -11, -7, 9, 14, 20]) box(x, 8.05, -23.02, 0.06, 0.53, 0.06, galvanized);
  const fence = (x0, x1, z) => {
    const height = 1.73;
    for (let x = x0; x <= x1; x += 2.45) box(x, height / 2, z, 0.074, height, 0.074, galvanized, { cast: false });
    box((x0 + x1) / 2, height - 0.04, z, x1 - x0, 0.064, 0.064, galvanized, { cast: false });
    box((x0 + x1) / 2, 0.07, z, x1 - x0, 0.040, 0.040, galvanized, { cast: false });
    // Mip-filter the wire mesh instead of rasterizing hundreds of hairline boxes.
    const chain = xf(new THREE.PlaneGeometry(x1 - x0, 1.61), (x0 + x1) / 2, .88, z + .03, 0, Math.PI);
    const uv = chain.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / .36, uv.getY(i) * 3.8);
    addStatic(chain, art.fence, { cast: false, receive: false });
  };
  fence(-18, -10, 12.9);
  fence(10.3, 22.7, 12.9);
  fence(-15, 17, 33);
  staticBox(0, 0.92, 33, 16, 0.92, 0.05, SURF.rail);

  // Large original park mural on the old drain retaining wall.
  box(-11.4, 1.91, 7.9, 0.68, 3.82, 22.2, walls, { uv: 0.45 });
  addStatic(xf(new THREE.PlaneGeometry(17.8, 3.56), -11.054, 1.9, 7.9, 0, Math.PI / 2, 0), art.mural, { cast: false });
  box(-11.4, 3.87, 7.9, 0.85, 0.20, 22.5, navy);
  staticBox(-11.4, 1.91, 7.9, 0.34, 1.91, 11.1, SURF.wall);
  box(0, 2.45, 35, 34, 4.9, 0.78, walls, { uv: 0.33 });
  box(0, 4.98, 35, 34.45, 0.25, 1.02, navy);
  staticBox(0, 2.45, 35, 17, 2.45, 0.39, SURF.wall);
  // The two culverts sit behind the fence and clear the return bank. The inner
  // wall and grating are recessed, so the openings read from the side in Scout.
  addStatic(xf(new THREE.PlaneGeometry(33.88, 4.77), 0, 2.45, 34.57, 0, Math.PI), art.channel, { cast: false });
  box(0, 4.88, 34.41, 34, .065, .11, mint, { cast: false });
  for (const x of [-12.4, 12.4]) {
    const ring = (r0, r1, z, mat) => addStatic(xf(new THREE.RingGeometry(r0, r1, 36), x, 2.32, z, 0, Math.PI), mat, { cast: false });
    addStatic(xf(new THREE.CircleGeometry(2.08, 36), x, 2.32, 34.52, 0, Math.PI), navy, { cast: false });
    ring(2, 2.28, 33.71, galvanized);
    ring(1.87, 2, 33.71, melon);
    ring(2.14, 2.21, 33.70, navy);
    for (const r of [2.28, 1.87]) {
      const half = r === 1.87 ? -.41 : .41; // reverse the inside face
      addStatic(xf(lathe([[r, -half], [r, half]], 36), x, 2.32, 34.12, Math.PI / 2), walls, { cast: false });
    }
    for (let j = -4; j <= 4; j++) {
      const dx = j * .40, h = 2 * Math.sqrt(1.87 ** 2 - dx ** 2);
      box(x + dx, 2.32, 34.18, .079, h, .085, galvanized, { cast: false });
    }
  }

  // Rail lines and loose rubber make the drop and bank routes more destructive.
  for (const [x0, x1, z0, z1] of [[3.75, 6.05, 5.1, 5.82], [3.05, 6.6, 17.3, 17.9], [-1.40, 2.55, 19.5, 19.5]]) {
    pipe(V3(x0, 0.68, z0), V3(x1, 0.68, z1), 0.06, sunYellow, PARK_RAIL);
    for (const [x, z] of [[x0, z0], [x1, z1]]) {
      pipe(V3(x, 0.06, z), V3(x, 0.68, z), 0.057, galvanized, PARK_RAIL);
      box(x, 0.045, z, 0.28, 0.087, 0.22, navy);
    }
  }
  for (const [x, z] of [[5.62, 7.1], [6.35, 8.0], [3.2, 10.4], [4.1, 12.1], [1.10, 16.7], [4.6, 19.2], [6.35, 18.9]]) {
    tread(x, z); tread(x, z, 1);
  }

  // Oversized deck arrows and safety boards remain readable in the moving camera.
  for (const [x, text, mat] of [[-7.8, 'KEEP CLEAR', mint], [8.7, 'DROP IN', melon]]) {
    box(x, PARK_DECK + 0.57, -10.0, 0.085, 1.1, 0.1, navy);
    box(x, PARK_DECK + 1.41, -10.0, 1.33, 0.60, 0.055, mat);
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 208;
    const ink = canvas.getContext('2d'); ink.fillStyle = '#162d32'; ink.textAlign = 'center';
    ink.font = 'bold 70px sans-serif'; ink.fillText(text, 256, 130);
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = MAXANI;
    addStatic(xf(new THREE.PlaneGeometry(1.30, 0.59), x, PARK_DECK + 1.41, -10.031, 0, Math.PI, 0), std(0xffffff, 0.88, 0, { map, transparent: true, depthWrite: false, ...INK_DEPTH }), { cast: false });
  }
  for (const [x, z] of [[-14, 7], [13.3, 9.6], [-12.4, 25.4], [11.5, 26.8]]) {
    addStatic(xf(new THREE.CylinderGeometry(0.066, 0.17, 7.5, 8), x, 3.75, z), navy);
    box(x, 7.36, z, 1.06, 0.12, 0.21, navy);
    for (const s of [-1, 1]) {
      box(x + s * 0.31, 7.29, z, 0.41, 0.14, 0.29, galvanized, { cast: false });
      box(x + s * .31, 7.26, z - .15, .35, .09, .06, cream, { cast: false });
    }
  }
  for (const [x, z, scale] of [[-22, -9, 1.2], [-19, 0, 1.0], [-17, 17, 1.5], [-20, 28, 0.85], [17, -8, 1.4], [18.5, 3, 1.1], [24, 16, 1.5], [22, 24, 1.3], [15, 43, 1.2], [-23, 43, 1.6]]) {
    farTree(x, z, scale);
  }
  const blocks = [[-38, 30, 13, 9], [-25, 61, 10, 14], [-6, 65, 16, 10], [13, 61, 12, 15], [36, 37, 18, 12], [48, 8, 14, 8]];
  for (const [i, [x, z, w, h]] of blocks.entries()) {
    const siding = i % 2 ? fadedStucco : weatheredBrick;
    box(x, h / 2, z, w, h, 9, siding, { uv: 0.55, cast: false });
    box(x, h + 0.08, z, w + 0.4, 0.16, 9.35, navy, { cast: false });
    box(x + w * 0.26, h + 1.05, z + 1.56, w * 0.26, 2.1, 3, siding, { uv: 0.45, cast: false });
    for (let y = 3; y < h - 1.1; y += 2.65) {
      box(x, y - 0.79, z - 4.52, w, 0.10, 0.19, deck, { cast: false });
      for (let dx = -w / 2 + 1.4; dx < w / 2 - 0.9; dx += 2.64) {
        box(x + dx, y, z - 4.515, 1.31, 1.56, 0.07, navy, { cast: false });
        box(x + dx, y, z - 4.56, 1.13, 1.34, 0.045, MAT.window, { cast: false });
        box(x + dx, y - 0.70, z - 4.575, 1.43, 0.09, 0.15, deck, { cast: false });
      }
    }
  }
  for (const [x, z, w, h] of [[28, 69, 9, 14], [-39, 79, 17, 20], [-17, 93, 12, 27], [3, 96, 16, 26], [20, 91, 11, 21], [42, 75, 18, 17], [63, 60, 21, 24]]) {
    box(x, h / 2, z, w, h, 11, w < 14 ? MAT.cityC : MAT.cityB, { uv: 0.18, cast: false });
  }
}
