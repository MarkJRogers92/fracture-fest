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

function parkSurface(x0, x1, z0, z1, columns, rows, height, material, surface) {
  const positions = [], indices = [];
  for (let r = 0; r <= rows; r++) {
    const z = lerp(z0, z1, r / rows);
    for (let c = 0; c <= columns; c++) {
      const x = lerp(x0, x1, c / columns);
      positions.push(x, height(x, z), z);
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
  addStatic(geometry, material, { cast: false, uv: 0.55 });
  const desc = RAPIER.ColliderDesc.trimesh(new Float32Array(positions), new Uint32Array(indices), RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES);
  STATIC.push({ desc: desc.setFriction(0.78), surf: surface });
}

function buildSkatepark() {
  const deck = std(0xb3a69e, 0.92, 0, { map: TX.concrete });
  const ramp = std(0x819b9d, 0.91, 0, { map: TX.concrete });
  const court = std(0x8a9199, 0.94, 0, { map: TX.concrete });
  const walls = std(0x636679, 0.94, 0, { map: TX.concrete });
  const weatheredBrick = std(0xc39076, 0.94, 0, { map: TX.brick, emissive: 0x312423, emissiveIntensity: 0.4 });
  const fadedStucco = std(0xbdb3a0, 0.97, 0, { map: TX.concrete, emissive: 0x332a23, emissiveIntensity: 0.4 });
  const green = std(0x94bd80, 0.95, 0, { map: TX.grass });
  const navy = std(0x143938, 0.85);
  const mint = std(0x72d3aa, 0.70);
  const melon = std(0xf27754, 0.67);
  const cream = std(0xf5e1ae, 0.65);
  const sunYellow = std(0xffc44b, 0.69);
  const tire = std(0x28272c, 0.92);
  const galvanized = std(0x9aa6aa, 0.62, 0.22);
  const box = (x, y, z, w, h, d, mat, options) => addStatic(xf(new THREE.BoxGeometry(w, h, d), x, y, z), mat, options);
  const flat = (x, y, z, w, d, mat, angle = 0) => addStatic(xf(new THREE.PlaneGeometry(w, d), x, y, z, -Math.PI / 2, 0, angle), mat, { cast: false });
  const pipe = (a, b, radius, mat, surface) => {
    const { mid, len, q, desc } = capsuleBetween(a, b, radius);
    const mesh = new THREE.CylinderGeometry(radius, radius, len, 8).applyQuaternion(q).translate(mid.x, mid.y, mid.z);
    addStatic(mesh, mat);
    if (surface) STATIC.push({ desc: desc.setFriction(0.65), surf: surface });
  };
  const tread = (x, z, layer = 0) => {
    const r = 0.33, thickness = 0.21;
    const model = propMesh(g => {
      const band = new THREE.Mesh(new THREE.TorusGeometry(r - 0.09, 0.09, 8, 20), tire);
      band.rotation.x = Math.PI / 2;
      band.scale.z = 1.16;
      g.add(band);
      for (const side of [-1, 1]) {
        const seam = new THREE.Mesh(new THREE.TorusGeometry(r - 0.10, 0.016, 6, 20), galvanized);
        seam.rotation.x = Math.PI / 2;
        seam.position.y = side * 0.084;
        g.add(seam);
      }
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
  flat(3.3, 0.005, 11.5, 9.9, 41, court);
  flat(-1.60, 0.013, 12, 0.06, 27, mint);
  flat(8.10, 0.013, 12, 0.07, 27, melon);

  parkSurface(PARK_LEFT_EDGE, PARK_SOFT_EDGE, PARK_LIP, 3.87, 12, 24, (x, z) => Math.max(0.018, parkRollIn(x, z)), green, PARK_TURF);
  parkSurface(PARK_SOFT_EDGE, PARK_BOWL_EDGE, PARK_LIP, 3.87, 14, 24, (x, z) => Math.max(0.018, parkRollIn(x, z)), ramp, PARK_RAMP);
  parkSurface(-1.4, 7.2, 20.35, 31.95, 8, 22, (_x, z) => Math.max(0.018, parkReturnBank(z)), ramp, PARK_RAMP);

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
  for (const [x, w, paint, words] of [[-4.4, 5.9, mint, 'RUNOUT'], [0.4, 4.0, cream, 'BOWL'], [5.45, 6.1, melon, 'DROP']]) {
    flat(x, PARK_DECK + 0.013, -8.80, w - 0.26, 0.44, paint);
    for (const edge of [-1, 1]) flat(x + edge * (w / 2 - 0.11), PARK_DECK + 0.012, -13.5, 0.065, 12.6, paint);
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 160;
    const ink = canvas.getContext('2d');
    ink.font = '900 92px Arial'; ink.textAlign = 'center';
    ink.fillStyle = '#f4dfbf'; ink.fillText(words, 256, 110);
    const label = new THREE.CanvasTexture(canvas); label.colorSpace = THREE.SRGBColorSpace;
    flat(x, PARK_DECK + 0.016, -11.2, 2.44, 0.76, std(0xffffff, 0.82, 0, { map: label, alphaTest: 0.4 }), Math.PI);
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
  // Sit the park against a flood channel and a road bridge so it reads as a real place.
  for (const x of [-19.2, -12.1, 12.2, 19.3]) {
    box(x, 3.65, -24.2, 0.98, 7.3, 1.07, walls, { uv: 0.4 });
    box(x, 6.78, -24.2, 1.42, 0.50, 1.15, walls);
    staticBox(x, 3.65, -24.2, 0.49, 3.65, 0.535, SURF.building);
  }
  box(0, 7.34, -24.55, 47, 0.78, 4.1, walls, { uv: 0.46 });
  box(0, 7.77, -22.7, 47, 0.19, 0.32, navy);
  box(0, 7.92, -23.02, 47, 0.09, 0.09, galvanized);
  const nameplate = document.createElement('canvas'); nameplate.width = 1024; nameplate.height = 192;
  const names = nameplate.getContext('2d');
  names.fillStyle = '#173934'; names.fillRect(0, 0, 1024, 192);
  names.strokeStyle = '#8dd5ad'; names.lineWidth = 8; names.strokeRect(12, 12, 1000, 168);
  names.textAlign = 'center'; names.fillStyle = '#f0d0a2'; names.font = '900 124px sans-serif';
  names.fillText('DRAINPIPE', 512, 138);
  const nameMap = new THREE.CanvasTexture(nameplate); nameMap.colorSpace = THREE.SRGBColorSpace;
  addStatic(xf(new THREE.PlaneGeometry(8.5, 1.59), 0, 7.15, -22.37), std(0xffffff, 0.78, 0, { map:nameMap, emissive: 0x989898, emissiveMap: nameMap, emissiveIntensity: 0.4 }), { cast: false });
  for (const x of [-16, -11, -7, 9, 14, 20]) box(x, 8.05, -23.02, 0.06, 0.53, 0.06, galvanized);
  const fence = (x0, x1, z) => {
    const height = 1.73;
    for (let x = x0; x <= x1; x += 2.45) box(x, height / 2, z, 0.074, height, 0.074, galvanized, { cast: false });
    box((x0 + x1) / 2, height - 0.04, z, x1 - x0, 0.064, 0.064, galvanized, { cast: false });
    box((x0 + x1) / 2, 0.07, z, x1 - x0, 0.040, 0.040, galvanized, { cast: false });
    for (let x = x0 + 0.6; x < x1 - 0.6; x += 0.52) {
      for (const turn of [-1, 1]) addStatic(xf(new THREE.BoxGeometry(0.014, 1.91, 0.014), x, 0.87, z + 0.03, 0, 0, turn * 0.48), galvanized, { cast: false });
    }
  };
  fence(-18, -10, 12.9);
  fence(10.3, 22.7, 12.9);
  fence(-15, 17, 33);
  staticBox(0, 0.92, 33, 16, 0.92, 0.05, SURF.rail);

  // Large original park mural on the old drain retaining wall.
  const artwork = document.createElement('canvas');
  artwork.width = 1536; artwork.height = 512;
  const ink = artwork.getContext('2d');
  ink.fillStyle = '#223944'; ink.fillRect(0, 0, 1536, 512);
  for (let i = 0; i < 10; i++) {
    ink.strokeStyle = ['#67cfaa', '#ed795b', '#eed492', '#4a8d82'][i % 4]; ink.lineWidth = 17 + i * 4;
    ink.beginPath(); ink.moveTo(-50, 300 + i * 22);
    ink.bezierCurveTo(320, 13 + i * 14, 670, 490 - i * 14, 920, 365 + i * 24);
    ink.bezierCurveTo(1130, 210 - i * 19, 1290, 164 + i * 17, 1580, 100 + i * 17); ink.stroke();
  }
  ink.fillStyle = '#083331';
  ink.fillRect(0, 392, 1536, 120);
  ink.font = 'bold 72px sans-serif'; ink.textAlign = 'left';
  ink.fillStyle = '#f3d6a3'; ink.fillText('DRAINPIPE SKATEPARK', 87, 485);
  ink.save(); ink.translate(790, 237); ink.rotate(-0.105);
  ink.font = '900 198px sans-serif'; ink.textAlign = 'center'; ink.lineJoin = 'round'; ink.lineWidth = 22;
  ink.strokeStyle = '#193b40'; ink.strokeText('SEND IT', 0, 42);
  ink.fillStyle = '#ff896b'; ink.fillText('SEND IT', 0, 42); ink.restore();
  const texture = new THREE.CanvasTexture(artwork); texture.colorSpace = THREE.SRGBColorSpace;
  const mural = std(0xffffff, 0.92, 0, { map: texture, emissive: 0x989898, emissiveMap: texture, emissiveIntensity: 0.38 });
  box(-11.4, 1.91, 7.9, 0.68, 3.82, 22.2, walls, { uv: 0.45 });
  addStatic(xf(new THREE.PlaneGeometry(17.8, 3.56), -11.054, 1.9, 7.9, 0, Math.PI / 2, 0), mural, { cast: false });
  box(-11.4, 3.87, 7.9, 0.85, 0.20, 22.5, navy);
  staticBox(-11.4, 1.91, 7.9, 0.34, 1.91, 11.1, SURF.wall);
  box(0, 2.45, 35, 34, 4.9, 0.78, walls, { uv: 0.33 });
  box(0, 4.98, 35, 34.45, 0.25, 1.02, navy);
  staticBox(0, 2.45, 35, 17, 2.45, 0.39, SURF.wall);
  for (const x of [-11.2, -7.4, -3.7, 0, 3.7, 7.4, 11.2]) {
    const arrow = new THREE.Shape();
    arrow.moveTo(-0.82, 0.44); arrow.lineTo(-0.58, 0.6); arrow.lineTo(0.13, 0);
    arrow.lineTo(-0.58, -0.6); arrow.lineTo(-0.82, -0.44); arrow.lineTo(-0.28, 0); arrow.closePath();
    addStatic(xf(new THREE.ShapeGeometry(arrow), x, 2.51, 34.604, 0, Math.PI, 0), melon, { cast: false });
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
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
    addStatic(xf(new THREE.PlaneGeometry(1.30, 0.59), x, PARK_DECK + 1.41, -10.031, 0, Math.PI, 0), std(0xffffff, 0.88, 0, { map, alphaTest: 0.4 }), { cast: false });
  }
  for (const [x, z] of [[-14, 7], [13.3, 9.6], [-12.4, 25.4], [11.5, 26.8]]) {
    addStatic(xf(new THREE.CylinderGeometry(0.066, 0.17, 7.5, 8), x, 3.75, z), navy);
    box(x, 7.36, z, 1.06, 0.12, 0.21, navy);
    for (const s of [-1, 1]) {
      box(x + s * 0.31, 7.29, z, 0.41, 0.14, 0.29, galvanized, { cast: false });
      box(x + s * 0.31, 7.205, z, 0.35, 0.023, 0.21, MAT.lampGlass, { cast: false });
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
