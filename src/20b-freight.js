// Freight Depot 04. A single sheet carries the shutters, cargo, gantry and route paint.
// The ribs are painted into the steel instead of hundreds of narrow shadow-casting slats.
function yardGraphics() {
  const navy = '#122338', chalk = '#ffeed2', safety = '#ffc028';
  const colors = ['#ca4423', '#087889', '#345077', '#e79812'];
  const sides = [], doors = [], lanes = [];
  const mark = (g, x, y, size, color) => {
    g.save(); g.translate(x, y); g.scale(size, size);
    g.fillStyle = color;
    for (let i = 0; i < 3; ++i) {
      g.beginPath(); g.moveTo(0, 0); g.lineTo(16, 0); g.lineTo(34, 21);
      g.lineTo(16, 42); g.lineTo(0, 42); g.lineTo(18, 21); g.fill(); g.translate(24, 0);
    }
    g.restore();
  };
  const mast = [0, 880, 768, 144], dock = [0, 544, 256, 240], hazard = [768, 880, 256, 144];
  const tex = makeTex(1024, 1024, g => {
    const rect = (x, y, w, h, paint) => { g.fillStyle = paint; g.fillRect(x, y, w, h); };
    const label = (s, x, y, size, max, paint) => {
      g.font = '900 ' + size + 'px sans-serif'; g.fillStyle = paint; g.fillText(s, x, y, max);
    };
    for (const [i, color] of colors.entries()) {
      const light = i === 3 ? navy : chalk;
      const x = (i % 2) * 512, y = (i >> 1) * 160;
      sides.push([x, y, 512, 160]);
      g.save(); g.translate(x, y);
      rect(0, 0, 512, 160, color);
      if (i === 0) {
        mark(g, 70, 48, 1.34, light);
        label('STRIKE LINE', 190, 95, 54, 245, light);
      } else if (i === 1) {
        g.fillStyle = '#fff3d9b8';
        for (let j = 0; j < 3; j++) {
          g.beginPath(); g.arc(80 + j * 43, 95, 24, Math.PI, 2 * Math.PI); g.fill();
        }
        label('TIDEWAY', 218, 95, 50, 213, '#fff3d9b8');
      } else {
        // Plainer freight between the two carriers gives the crowd a quieter backdrop.
        rect(26, 23, 103, 29, navy); label('FR 761-' + i, 32, 45, 22, 90, chalk);
        rect(30, 106, 46, 14, chalk); rect(82, 106, 30, 14, safety);
      }
      for (let j = 14; j < 492; j += 19) {
        rect(j, 4, 4, 152, '#1317325c'); rect(j + 4, 4, 6, 152, '#1216281a'); rect(j + 10, 4, 3, 152, '#fff7d640');
      }
      rect(30, 134, 18, 10, safety); rect(462, 134, 18, 10, safety);
      g.restore();
      doors.push([256 * i, 320, 256, 224]);
      g.save(); g.translate(256 * i, 320);
      rect(0, 0, 256, 224, color); rect(122, 0, 12, 224, navy);
      for (let j = 16; j < 201; j += 29) {
        for (const k of [6, 136]) {
          rect(k, j, 114, 22, '#fff9cd20'); rect(k, j + 19, 114, 3, '#15192772');
        }
      }
      rect(157, 25, 85, 43, navy); label('SL-0' + (4 + i), 161, 59, 32, 75, chalk);
      mark(g, 30, 48, 0.88, light);
      rect(28, 149, 62, 34, chalk); rect(33, 154, 52, 6, navy); rect(33, 164, 30, 4, navy);
      g.restore();
    }

    rect(0, 544, 256, 240, '#425870');
    for (let j = 546; j < 780; j += 12) {
      rect(0, j, 256, 2, '#17283b'); rect(0, j + 2, 256, 2, '#85959f');
    }
    for (let i = 0; i < 3; ++i) {
      const x = 14 + 80 * i;
      rect(x, 598, 68, 32, navy); rect(x + 4, 602, 60, 23, '#ffae49'); rect(x + 4, 602, 60, 7, chalk);
    }
    rect(0, 704, 256, 13, '#151b2c'); rect(0, 718, 256, 10, safety);

    for (const [i, text] of ['PALLETS', 'CARTONS', 'DRUMS'].entries()) {
      const x = i * 336;
      lanes.push([x, 784, 336, 96]);
      rect(x, 784, 336, 96, navy); rect(x + 7, 791, 76, 82, safety);
      label('0' + (i + 1), x + 12, 856, 66, 65, navy);
      label(text, x + 93, 853, 56, 224, chalk);
    }
    // Three loading doors have matching bay numbers. The two outer bays repeat the plain shutter.
    for (let i = 0; i < 3; ++i) {
      const x = 256 + i * 256;
      g.drawImage(g.canvas, 0, 544, 256, 240, x, 544, 256, 240);
      label('0' + (i + 1), x + 74, 694, 73, 110, chalk);
    }
    rect(...mast, navy); mark(g, 25, 915, 1.72, safety);
    label('STRIKE LINE', 183, 980, 91, 425, chalk);
    rect(632, 880, 136, 144, safety); label('04', 644, 989, 106, 104, navy);
    rect(...hazard, navy);
    mark(g, 805, 903, 2.25, safety);
  });
  tex.image.dataset.venue = 'freight';
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  // A little reflected light keeps labels readable even in the deep shadow of the containers.
  const ink = std(0xffffff, 0.8, 0, { ...INK_DEPTH, map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.2 });
  const plate = (cell, x, y, z, w, h, yaw = 0, floor = false) => {
    const [u, v, a, b] = cell, g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
    // Inset to avoid pulling in palette neighbours at distance.
    for (let i = 0; i < uv.count; ++i) uv.setXY(i,
      (u + 5 + uv.getX(i) * (a - 10)) / 1024, 1 - (v + 5 + (1 - uv.getY(i)) * (b - 10)) / 1024);
    addStatic(xf(g, x, y, z, floor ? -Math.PI / 2 : 0, floor ? 0 : yaw, floor ? Math.PI : 0), ink, { cast: false });
  };
  const pane = std(0xffe6a3, 0.4, 0, { emissive: 0xffae42, emissiveIntensity: 1.6 });
  return { plate, sides, doors, lanes, dock, mast, hazard, pane };
}

// All six rolling drums use the same mesh. Flanges, paint, label and cap move as one.
function yardDrum() {
  const parts = [];
  function piece(g, hex) {
    const tint = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; ++i) tint.toArray(a, 3 * i);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g);
  }
  piece(new THREE.CylinderGeometry(0.335, 0.335, 0.93, 22), 0x139bad);
  for (const y of [-0.438, -0.22, 0.22, 0.438]) piece(
    new THREE.TorusGeometry(0.334, 0.03, 5, 22).rotateX(Math.PI / 2).translate(0, y, 0),
    Math.abs(y) > 0.4 ? 0x9bb2b7 : 0x105264);
  piece(new THREE.CylinderGeometry(0.34, 0.34, 0.15, 22, 1, true).translate(0, 0.065, 0), 0xffcd3a);
  piece(new THREE.CylinderGeometry(0.051, 0.051, 0.026, 8).translate(0.17, 0.46, 0), 0x26354a);
  const geo = mergeGeometries(parts);
  geo.name = 'freight-drum';
  return new THREE.Mesh(geo, std(0xffffff, 0.56, 0.18, { vertexColors: true }));
}

// The transfer crane stays behind the last row of containers. The sidings, wagons and
// perimeter lighting are all beyond the fence, outside the playable lanes.
function yardTerminal(art, { chrome, shadow, marine, mutedYellow }) {
  const { plate, sides, mast, pane } = art;
  const beam = (x, y, z, w, h, d, mat, rz = 0, rx = 0) =>
    addStatic(xf(new THREE.BoxGeometry(w, h, d), x, y, z, rx, 0, rz), mat, { cast: false });
  const orange = std(0xf85e1b, 0.7, 0.1, { emissive: 0xd74012, emissiveIntensity: 0.24 });
  const z = 46;
  for (const sign of [-1, 1]) {
    const x = sign * 16;
    for (const d of [-1, 1]) {
      beam(x, 5.1, z + d * 2.75, 1.1, 10.6, 1.05, orange, 0, -d * 0.32);
      beam(x, 0.49, z + d * 4.3, 1.65, 0.96, 2.45, shadow);
      beam(x - sign * 1.7, 8.1, z + d, 0.5, 5.6, 0.58, orange, sign * 0.72);
    }
    beam(x, 1.2, z, 1.36, 0.58, 10, orange);
    beam(x, 12.6, z, 0.32, 1.16, 0.32, shadow);
    beam(x, 13.3, z, 0.4, 0.26, 0.4, pane);
  }
  for (const y of [9.95, 12.05]) {
    beam(0, y, z, 40, 0.51, 3.4, orange);
    beam(0, y - 0.21, z - 1.74, 40, 0.1, 0.1, mutedYellow);
  }
  for (let i = 0; i < 20; i++) beam(i * 2 - 19, 11, z - 1.35, 0.3, 2.8, 0.3, orange, i % 2 ? 0.8 : -0.8);
  plate(mast, 0, 11, z - 1.9, 11.8, 2.25, Math.PI);
  for (const x of [-16, -10, 10, 16]) beam(x, 9.65, z - 1.6, 1.5, 0.22, 0.22, pane);
  // Hoist, suspended load and a glass-fronted operator's cab.
  beam(8, 12.74, z, 8.2, 0.88, 3.3, shadow);
  beam(8, 13.15, z, 7.4, 0.64, 2.7, orange);
  beam(13.5, 8.95, z, 2.5, 1.9, 2.85, mutedYellow);
  beam(13.5, 9.12, z - 1.45, 2.25, 1, 0.1, marine);
  for (const x of [4.6, 11.4]) for (const d of [-1, 1]) beam(x, 8.9, z + d, 0.11, 1.95, 0.11, shadow);
  beam(8, 7.85, z, 9.3, 0.46, 3.1, mutedYellow);
  beam(8, 6.45, z, 9, 2.48, 2.65, marine);
  plate(sides[1], 8, 6.45, z - 1.35, 9, 2.45, Math.PI);

  for (const s of [-1, 1]) {
    // A short line of intermodal wagons faces both possible tumble-camera angles.
    const x = s * 23, yaw = -s * Math.PI / 2;
    beam(x, 0.08, 8, 4.2, 0.16, 64, shadow);
    for (const d of [-1, 1]) beam(x + d, 0.21, 8, 0.1, 0.12, 64, chrome);
    for (const [i, at] of [-13, -3, 7, 17, 27].entries()) {
      beam(x, 1, at, 3.15, 0.5, 9.8, shadow);
      beam(x, 1.22, at, 3.21, 0.18, 9.62, mutedYellow);
      if (i !== 2) {
        beam(x, 2.65, at, 2.85, 2.68, 9.2, marine);
        plate(sides[(i + 1 + s) % 4], x - s * 1.46, 2.65, at, 9.2, 2.68, yaw);
      }
      for (const p of [-3.9, -2.7, 2.7, 3.9])
        addStatic(xf(new THREE.CylinderGeometry(0.48, 0.48, 2.4, 8), x, 0.61, at + p, 0, 0, Math.PI / 2), shadow, { cast: false });
    }
    for (const at of [2, 16, 29]) {
      beam(s * 10.4, 6.26, at, 1, 0.54, 0.44, shadow);
      for (const d of [-1, 1]) beam(s * 10.4 + d * 0.22, 6.27, at, 0.35, 0.34, 0.5, pane);
    }
    plate(mast, s * 33.45, 4.6, 9, 12, 2.25, yaw);
  }
}
