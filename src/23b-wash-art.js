// Suds City. A single opaque sheet for the roadside marquee, mascot, bay
// columns, ticket window and shop fronts. No extra lights or reflection pass.
function washGraphics() {
  const ink = '#0b1746', sea = '#1459bf', ice = '#2af3ec', pink = '#fb267f', sun = '#ffcf33', paper = '#fffbec';
  const rect = (g, c, ...args) => { g.fillStyle = c; g.fillRect(...args); };
  const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
  const paint = (g, path, c) => { g.fillStyle = c; g.fill(new Path2D(path)); };
  function type(g, label, x, y, size, width, color) {
    g.fillStyle = color; g.font = '400 ' + size + 'px Bungee, sans-serif';
    g.textBaseline = 'middle'; g.textAlign = 'center';
    g.fillText(label, x, y + size * .043, width);
    return Math.min(width, g.measureText(label).width);
  }
  const spray = seededRandom('wash-sign');
  function bubbles(g, w, h) {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#12338a'); grad.addColorStop(1, '#168cb7'); rect(g, grad, 0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      const x = spray() * w, y = spray() * h, r = (spray() * 41 + 9) * Math.min(1, w / 340);
      dot(g, x, y, r, '#93fefc52'); dot(g, x, y, r * .91, '#0050a78c'); dot(g, x - .34 * r, y - .50 * r, r * .18, '#e8faffad');
    }
    for (const [i, color] of [ice, paper, pink, ink].entries()) {
      g.save(); g.translate(0, h * (.68 + i * .067)); g.scale(w, h);
      paint(g, 'M0 0 Q.19 .27 .54 .02 T1 0 V.4 H0Z', color); g.restore();
    }
  }
  function mascot(g, x, y, size) {
    g.save(); g.translate(x, y); g.scale(size, size); g.rotate(-.12);
    // The sunglasses and smile stay readable even on the side posts.
    for (const [scale, color] of [[1, ink], [.91, paper], [.84, ice]]) {
      g.save(); g.scale(scale, scale);
      paint(g, 'M0 -118 C-20 -90 -97 -38 -97 6 A97 97 0 0 0 97 6 C97 -39 30 -79 0 -118Z', color); g.restore();
    }
    paint(g, 'M-86 -18 H86 V-6 H77 Q68 46 23 19 Q10 8 8 -6 H-8 Q-18 42 -62 18 Q-77 6 -77 -6 H-86Z', ink);
    for (const sx of [-41, 41]) {
      g.save(); g.translate(sx, 0); paint(g, 'M0 -10 H15 L-7 15 H-22Z', '#668ecc'); g.restore();
    }
    paint(g, 'M-39 37 Q0 48 39 33 Q8 92 -39 37Z', ink);
    paint(g, 'M-23 47 Q-6 68 19 48Z', paper);
    dot(g, -25, -52, 10, paper); dot(g, -11, -68, 5, paper);
    g.restore();
  }
  const zones = {};
  const sheet = makeTex(1536, 1024, g => {
    function tile(name, x, y, w, h, draw) {
      zones[name] = [x, y, w, h];
      g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip();
      rect(g, ink, 0, 0, w, h); draw(w, h); g.restore();
    }
    tile('marquee', 0, 0, 1536, 288, (w, h) => {
      bubbles(g, w, h); mascot(g, 147, 148, 1.18);
      g.save(); g.translate(720, 131); g.transform(1, -.028, -.17, 1, 0, 0);
      let size;
      for (const [y, col] of [[21, ink], [12, pink], [0, paper]]) size = type(g, 'SUDS CITY', 0, y, 196, 878, col);
      g.restore();
      rect(g, ink, 1190, 29, 304, 224); rect(g, pink, 1181, 20, 304, 224);
      type(g, 'CAR', 1333, 81, 115, 251, sun);
      size += 70 + type(g, 'WASH', 1333, 179, 108, 264, paper);
      g.canvas.dataset.label = 'SUDS CITY CAR WASH'; g.canvas.dataset.fit = String(size / w);
    });
    tile('post', 0, 288, 216, 432, (w, h) => {
      bubbles(g, w, h);
      // Sparkle badges on the pillars flank a single, central brand mark.
      for (const [x, y, r] of [[92, 115, 70], [154, 61, 34], [166, 146, 20]]) {
        g.save(); g.translate(x, y); g.scale(r, r);
        paint(g, 'M0 -1 Q.1 -.1 1 0 Q.1 .1 0 1 Q-.1 .1 -1 0 Q-.1 -.1 0 -1', paper); g.restore();
      }
      for (const [y, col] of [[200, paper], [268, sun], [336, pink]]) {
        g.save(); g.translate(108, y); paint(g, 'M-73 0 L0 28 L73 0 V39 L0 67 L-73 39Z', col); g.restore();
      }
    });
    tile('start', 216, 288, 768, 96, () => {
      for (const s of [-1, 1]) for (const [i, c] of [pink, sun, ice].entries()) {
        g.save(); g.translate(384 + s * (342 - 58 * i), 8); g.scale(s, 1);
        paint(g, 'M0 0 H40 L14 40 L40 80 H0 L-26 40Z', c); g.restore();
      }
    });
    // Reuse the two ends on the reverse of each gate arm.
    zones.left = [216, 288, 194, 96]; zones.right = [790, 288, 194, 96];
    tile('vac', 984, 288, 240, 96, () => type(g, 'VACUUM', 120, 48, 64, 210, ice));
    tile('cash', 1224, 288, 312, 96, () => type(g, 'PAY HERE', 156, 48, 69, 277, sun));
    tile('wall', 216, 384, 768, 336, (w, h) => bubbles(g, w, h));
    tile('pole', 984, 384, 552, 288, (w, h) => {
      bubbles(g, w, h);
      type(g, 'SUDS CITY', 276, 74, 96, 476, paper);
      rect(g, pink, 18, 131, 516, 105);
      type(g, '$5 EXPRESS', 276, 184, 83, 470, sun);
    });
    tile('pit', 984, 672, 552, 80, () => type(g, 'FOAM PIT', 276, 40, 78, 413, paper));
    tile('glass', 0, 720, 320, 304, () => {
      const grad = g.createLinearGradient(0, 0, 0, 304);
      grad.addColorStop(0, '#2361aa'); grad.addColorStop(1, ink);
      rect(g, grad, 0, 0, 320, 304); rect(g, sun, 10, 30, 300, 8);
      for (let j = 0; j < 3; j++) {
        for (let i = 0; i < 8; i++) rect(g, [pink, sun, ice, paper][(i * 3 + j) % 4], 24 + i * 24, 109 + 51 * j + (i % 3) * 8, 18, 38);
        rect(g, ink, 14, 145 + 51 * j, 214, 31); rect(g, '#bfdcee', 14, 145 + 51 * j, 214, 6);
      }
      paint(g, 'M2 265 L115 0 H175 L44 304 H2Z M95 304 L231 0 H258 L122 304Z', '#adf9ff48');
      for (const x of [6, 215, 304]) rect(g, ink, x, 0, 10, 304);
      rect(g, paper, 235, 120, 5, 60);
    });
    for (let i = 0; i < 4; i++) tile('shop' + i, 320 + i * 304, 752, 304, 80, () => {
      type(g, ['TAQUERIA', 'ARCADE', 'VIDEO 24', 'DONUTS'][i], 152, 40, 63, 269, [sun, ice, pink, paper][i]);
    });
    tile('stage', 320, 832, 1216, 192, () => {
      for (const [i, color] of [ice, sun, pink].entries()) {
        const x = 7 + 402 * i;
        rect(g, color, x, 6, 395, 180); rect(g, ink, x + 9, 15, 377, 162);
        type(g, ['01 / SOAP', '02 / RINSE', '03 / SHINE'][i], x + 197, 96, 80, 351, color);
      }
    });
  });
  sheet.image.dataset.venue = 'wash';
  const paintMat = std(0xffffff, .63, .04, { ...INK_DEPTH, map: sheet, emissiveMap: sheet, emissive: 0xffffff, emissiveIntensity: .77 });
  function panel(name, x, y, z, w, h, yaw = Math.PI) {
    const [u, v, tw, th] = zones[name], plane = new THREE.PlaneGeometry(w, h), uv = plane.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i,
      (u + 4 + uv.getX(i) * (tw - 8)) / 1536, 1 - (v + 4 + (1 - uv.getY(i)) * (th - 8)) / 1024);
    addStatic(xf(plane, x, y, z, 0, yaw), paintMat, { cast: false });
  }

  // Chute paint follows the same vertices as the ride surface, including
  // the lip. Decals would fight the ramp as the camera comes over the brow.
  function surface(h, body) {
    const map = makeTex(384, h, (g, w, h) => {
      body(g, w, h); g.globalCompositeOperation = 'multiply'; g.globalAlpha = .34;
      rect(g, g.createPattern(TX.concrete.image, 'repeat'), 0, 0, w, h);
    });
    map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
    return std(0xffffff, .52, .12, { map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .31 });
  }
  const stripes = (g, w, h) => {
    rect(g, '#93b8c9', 0, 0, w, h);
    for (let y = 55; y < h; y += 144) {
      rect(g, '#5f829f', 0, y, w, 2); rect(g, '#b5d6da', 0, y + 2, w, 2);
    }
    for (const x of [84, 264]) rect(g, '#19325a34', x, 0, 36, h);
    for (const x of [0, 334]) {
      rect(g, ink, x, 0, 50, h); rect(g, x ? pink : ice, x + 9, 0, 32, h);
      rect(g, paper, x ? x - 8 : x + 55, 0, 3, h);
    }
  };
  const run = surface(1536, (g, w, h) => {
    stripes(g, w, h);
    for (let i = 0; i < 12; i++) {
      g.save(); g.translate(192, 128 + Math.floor(i / 3) * 360 + (i % 3) * 60);
      paint(g, 'M-56 61 L0 27 L56 61 V33 L0 0 L-56 33Z', [sea, ink, paper][i % 3]); g.restore();
    }
    for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) rect(g, (i + j) % 2 ? paper : ink, i * 24, 1430 + j * 24, 24, 24);
  });
  const deck = surface(512, stripes);
  const conveyor = surface(1024, (g, w, h) => {
    rect(g, '#45627a', 0, 0, w, h);
    for (let y = 0; y < h; y += 32) { rect(g, ink, 0, y, w, 3); rect(g, '#6f8e96', 0, y + 3, w, 2); }
    for (const x of [60, 306]) {
      rect(g, ink, x, 0, 18, h);
      for (let y = 0; y < h; y += 24) rect(g, '#71979e', x, y, 18, 7);
      rect(g, x > 100 ? pink : ice, x - 8, 0, 6, h);
    }
    for (const [x, c] of [[0, '#00efff55'], [w, '#ff49883b']]) {
      const glow = g.createLinearGradient(x, 0, w / 2, 0); glow.addColorStop(0, c); glow.addColorStop(1, '#034df000');
      rect(g, glow, 0, 0, w, h);
    }
  });
  conveyor.roughness = .22; conveyor.metalness = .28;
  return { panel, run, deck, conveyor };
}

// A continuous stack of twisted fabric folds shades from the dark core to
// the outer tips. Vertex colour keeps each rotating / fading brush one mesh.
function washBrushGeometry(radius, height, horizontal) {
  const n = 16, steps = 9, pos = [], colors = [], index = [];
  const palette = [0x11cde2, 0x278af8, 0xff3684, 0xfeaf3a].map(c => new THREE.Color(c));
  for (let j = 0; j <= steps; j++) {
    const y = (j / steps - .5) * height;
    for (let i = 0; i < n * 2; i++) {
      const tip = i % 2, r = radius * (tip ? 1 : .54);
      const a = Math.PI * i / n + j * .17;
      const c = palette[Math.floor(i / 8)], k = tip ? 1 : .42;
      pos.push(r * Math.cos(a), y, r * Math.sin(a)); colors.push(c.r * k, c.g * k, c.b * k);
      const a0 = j * n * 2 + i, a1 = j * n * 2 + (i + 1) % (n * 2);
      if (j) index.push(a0, a1, a0 - 2 * n, a1, a1 - 2 * n, a0 - 2 * n);
    }
  }
  // The pleated rim is concave. Close both ends from the centre so the
  // triangles never overlap in the overhead view.
  const hub = pos.length / 3, b = steps * n * 2;
  pos.push(0, -height / 2, 0, 0, height / 2, 0);
  colors.push(.04, .06, .1, .04, .06, .1);
  for (let i = 0; i < n * 2; i++) {
    const next = (i + 1) % (2 * n);
    index.push(hub, i, next, hub + 1, b + next, b + i);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  shape.setIndex(index); shape.computeVertexNormals();
  if (horizontal) shape.rotateZ(Math.PI / 2);
  shape.name = 'wash-brush'; return shape;
}
