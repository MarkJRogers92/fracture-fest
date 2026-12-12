// Mercy's enamel signs, glazing, ambulance livery and painted bay share a
// single opaque sheet. Inset the atlas islands to protect their mip edges.
function mercyGraphics() {
  const ink = '#102838', blue = '#09507c', mint = '#28d3cc', orange = '#e42d22', paper = '#ffffee';
  const atlas = makeTex(1024, 1024, g => {
    const rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const label = (s, x, y, px, w, c = paper) => {
      g.fillStyle = c; g.font = '900 ' + px + 'px sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center';
      g.fillText(s, x, y, w);
    };
    const pulse = (x, y, w, c) => {
      g.save(); g.translate(x, y); g.scale(w, w);
      g.beginPath();
      for (const [a, b] of [[0, 0], [.24, 0], [.34, -.18], [.47, .36], [.62, -.38], [.74, 0], [1, 0]]) g.lineTo(a, b);
      g.strokeStyle = c; g.lineWidth = .058; g.lineJoin = 'round'; g.stroke(); g.restore();
    };
    rect(0, 0, 1024, 1024, ink);
    rect(0, 0, 1024, 146, blue);
    rect(6, 6, 136, 134, mint); pulse(19, 76, 110, ink);
    label('MERCY GENERAL', 581, 81, 103, 823);
    rect(0, 146, 1024, 148, orange); label('E M E R G E N C Y', 512, 227, 115, 937);

    // The drop-off texture covers exactly the Safety goal. Keep its centre
    // green and the label near the approach edge, clear of a parked chair.
    g.save(); g.translate(0, 294);
    rect(0, 0, 512, 664, '#19ae64');
    rect(8, 8, 496, 648, paper); rect(20, 20, 472, 624, '#11864c');
    rect(40, 40, 432, 584, '#1ca565');
    for (let y = 46; y < 620; y += 34) for (const x of [27, 474]) rect(x, y, 11, 16, '#84ffb3');
    label('DROP-OFF', 256, 532, 80, 410);
    rect(61, 461, 390, 6, paper); rect(61, 594, 390, 6, paper);
    // A white location marker with the hospital's pulse mark.
    g.save(); g.translate(256, 222);
    g.fillStyle = paper; g.beginPath(); g.arc(0, 0, 109, Math.PI * .8, Math.PI * 2.2); g.lineTo(0, 182); g.fill();
    g.fillStyle = '#0d8d52'; g.beginPath(); g.arc(0, 0, 88, 0, Math.PI * 2); g.fill();
    pulse(-74, 0, 148, paper); g.restore();
    g.globalCompositeOperation = 'multiply'; g.globalAlpha = .35;
    g.fillStyle = g.createPattern(TX.concrete.image, 'repeat'); g.fillRect(0, 0, 512, 664); g.restore();

    const glass = g.createLinearGradient(0, 300, 0, 572);
    glass.addColorStop(0, '#97e7ed'); glass.addColorStop(.42, '#34758b'); glass.addColorStop(1, '#0e2336');
    for (let i = 0; i < 4; i++) {
      const x = 516 + i * 126;
      rect(x + 3, 304, 120, 270, glass); rect(x + 8, 318, 110, 5, '#ffe297');
      rect(x + 5, 468, 116, 6, '#b1fcff'); rect(x + 7, 545, 112, 27, '#57798b');
      g.fillStyle = '#d5fff530'; g.beginPath(); g.moveTo(x + 3, 479); g.lineTo(x + 86, 304);
      g.lineTo(x + 123, 304); g.lineTo(x + 3, 538); g.fill();
      if (i === 1 || i === 2) { rect(x + 36, 389, 54, 54, blue); pulse(x + 41, 416, 44, paper); }
    }
    rect(512, 582, 512, 94, '#faf6ed');
    label('AMBULANCE', 768, 632, 72, 474, '#cc241e');
    rect(512, 676, 512, 108, paper);
    rect(526, 685, 86, 86, blue); pulse(532, 730, 74, mint);
    label('MERCY EMS', 814, 736, 66, 363, blue);
    rect(512, 784, 216, 240, blue); label('H', 620, 876, 181, 150);
    rect(519, 965, 202, 52, mint); label('24 HRS', 620, 994, 42, 180, ink);
    rect(728, 784, 296, 240, ink);
    rect(739, 796, 273, 48, orange); label('EMERGENCY', 875, 823, 35, 247);
    label('BAY  01', 875, 917, 74, 248); rect(740, 978, 272, 22, mint);
    rect(0, 958, 512, 66, blue); label('P A T I E N T   E X I T', 256, 995, 46, 460);
  });
  atlas.image.dataset.venue = 'mercy';
  const enamel = Lighting.register(std(0xffffff, .6, .03, { ...INK_DEPTH, map: atlas, emissive: 0xffffff, emissiveMap: atlas }));
  const art = {
    mercy: [0, 0, 1024, 146], er: [0, 146, 1024, 148], bay: [0, 294, 512, 664],
    doors: [512, 294, 512, 288], ambulance: [512, 582, 512, 94], ems: [512, 676, 512, 108],
    hospital: [512, 784, 216, 240], one: [728, 784, 296, 240], exit: [0, 958, 512, 66],
  };
  function panel(name, x, y, z, w, h, yaw = Math.PI) {
    const [left, top, width, height] = art[name];
    const geo = new THREE.PlaneGeometry(w, h), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (left + 5 + uv.getX(i) * (width - 10)) / 1024, 1 - (top + 5 + (1 - uv.getY(i)) * (height - 10)) / 1024);
    if (name === 'bay') geo.rotateZ(Math.PI).rotateX(-Math.PI / 2);
    else geo.rotateY(yaw);
    addStatic(geo.translate(x, y, z), enamel, { cast: false });
  }

  // Draw directly on the exact ribbon used by the trimesh collider. No
  // floating stripe cards or depth fighting on the curved transitions.
  const track = makeTex(256, 2048, (g, w, h) => {
    const y = z => Math.round(h * (RAMP_Z.foot - z) / (RAMP_Z.foot - RAMP_Z.flight1 + .4));
    const rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    rect(0, 0, w, h, '#e5ece6');
    for (let z = -4; z < 31; z += 2) { rect(0, y(z), w, 1.5, '#849198'); rect(0, y(z) + 1.5, w, 1, '#fff'); }
    rect(0, y(RAMP_Z.flight2), w, y(RAMP_Z.landing) - y(RAMP_Z.flight2), '#9ebfc3');
    for (const z of [RAMP_Z.flight1, RAMP_Z.landing, RAMP_Z.flight2]) {
      rect(0, y(z) - 11, w, 22, ink); rect(0, y(z) - 7, w, 14, mint);
      for (let i = 42; i < 220; i += 9) rect(i, y(z) - 4, 4, 8, '#16949a');
    }
    for (const s of [1, -1]) {
      g.save(); if (s === -1) { g.translate(w, 0); g.scale(-1, 1); }
      rect(0, 0, 37, h, blue); rect(4, 0, 7, h, mint); rect(31, 0, 3, h, paper);
      for (let z = -3; z < 31; z++) {
        const top = y(z);
        g.beginPath(); g.moveTo(13, top + 14); g.lineTo(21, top); g.lineTo(29, top + 14);
        g.lineWidth = 4; g.strokeStyle = paper; g.stroke();
      }
      g.restore();
    }
    g.globalCompositeOperation = 'multiply'; g.globalAlpha = .7;
    g.fillStyle = g.createPattern(TX.concrete.image, 'repeat'); g.fillRect(0, 0, w, h);
  });
  track.image.dataset.venue = 'mercy-flight';
  track.wrapS = track.wrapT = THREE.ClampToEdgeWrapping;
  const flight = std(0xffffff, .87, 0, { map: track, emissiveMap: track, emissive: 0xffffff, emissiveIntensity: .12,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  return { panel, flight };
}

// Vertex-painted construction kit. The trim, vehicle details and planting
// merge by shadow pass. Loose props keep their own transform and draw once.
function mercyKit() {
  const wall = std(0xffffff, .58, .08, { vertexColors: true });
  const lit = new THREE.MeshBasicMaterial({ vertexColors: true });
  const tint = (geo, hex) => {
    const color = new THREE.Color(hex), attr = new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3);
    for (let i = 0; i < attr.count; i++) attr.setXYZ(i, color.r, color.g, color.b);
    return geo.setAttribute('color', attr);
  };
  const draw = (geo, color, cast = false) => addStatic(tint(geo, color), wall, { cast });
  const bar = (x, y, z, w, h, d, color, cast = false) => draw(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color, cast);
  // Road paint is a single face each, with the hatching above its border.
  const paint = (x, z, w, d, color, yaw = 0, y = .012) => draw(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).rotateY(yaw).translate(x, y, z), color);
  const light = (x, y, z, w, h, d, color) => addStatic(tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color), lit, { cast: false, receive: false });
  function prop(build) {
    const list = [];
    const put = (geo, color) => list.push(tint(geo.index ? geo.toNonIndexed() : geo, color));
    build((x, y, z, w, h, d, color) => put(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color), put);
    return propMesh(g => g.add(new THREE.Mesh(Look.bake(mergeGeometries(list)), wall)));
  }
  return { bar, light, paint, draw, prop, navy: 0x133349, teal: 0x1ec5bf, ivory: 0xfff8eb, red: 0xe33425, black: 0x101820, gold: 0xffc146 };
}

function mercyCampus(kit, panel, fz) {
  const { bar, light, paint, draw, navy, teal, ivory, red, gold } = kit;
  // Ground the parked vehicles and landscaping when shadow maps are off.
  // One batch, with feathered edges and no write into the depth buffer.
  const shade = new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, color: 0x131327, opacity: .67,
    alphaMap: makeTex(64, 64, g => {
      const falloff = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      falloff.addColorStop(0, '#fff'); falloff.addColorStop(.52, '#cacaca'); falloff.addColorStop(1, '#000');
      g.fillStyle = falloff; g.fillRect(0, 0, 64, 64);
    }, false),
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const patch = (x, z, w, d, y = .008) => addStatic(xf(new THREE.PlaneGeometry(w, d), x, y, z, -Math.PI / 2), shade, { cast: false, receive: false });
  patch(0, 47.4, 4.9, 10.4);
  for (const s of [-1, 1]) {
    for (const z of [38, 44, 50]) patch(s * 11, z, 3.5, 7.25);
    for (const z of [26, 34, 42]) patch(s * 5, z, 3.6, 5);
    patch(s * 8, 2 * s, 5.5, 5.5, .169);
    patch(s * 9, 20 + 2 * s, 5.5, 5.5, .169);
  }
  // Clinical block behind the rider. Keep the head of the ramp clear for
  // the above-door aim camera. Wider piers hold up its projecting landing.
  const wing = (x, z, w, h, d, mat) => addStatic(new THREE.BoxGeometry(w, h, d).translate(x, h / 2, z), mat, { uv: .128, cast: false });
  wing(0, fz - 4, 30, 14, 8, MAT.cityB);
  for (const s of [-1, 1]) {
    wing(s * 24, -9, 18, s > 0 ? 18 : 21, 14, MAT.cityA);
    bar(s * 5.08, 5.8, fz + .26, 1.15, 11.6, .6, ivory, true);
    bar(s * 5.08, 6.1, fz + .6, .68, 10.6, .12, teal);
    bar(s * 5.95, 4, fz + 1, 6.2, .32, 2, ivory);
    bar(s * 5.95, 4.65, fz + 1.94, 6.2, 1, .14, navy);
    bar(s * 5.95, 5.17, fz + 1.94, 6.25, .12, .18, teal);
    for (const z of [fz + 2.3, -7]) bar(s * 2.58, 2, z, .52, 4, .52, navy);
  }
  for (const y of [3.55, 8.1, 12]) bar(0, y, fz + .18, 30.2, .29, .48, ivory);
  bar(0, 6.04, fz + .17, 8.88, 3.81, .38, navy);
  for (const s of [-1, 1]) panel('doors', s * 2.09, 5.62, fz + .4, 4.16, 2.9, 0);
  panel('exit', 0, 7.48, fz + .42, 5.8, .73, 0);
  bar(0, 9.92, fz + .24, 14.15, 2.23, .96, navy);
  panel('mercy', 0, 9.92, fz + .75, 13.8, 1.96, 0);
  light(0, 8.01, fz + .44, 8.9, .08, .06, 0xffdd99);

  // Sunken gardens seen from both descents. The side wings start beyond
  // the title sweep; the centre vista is open through to the hills.
  for (const s of [-1, 1]) {
    for (const [z, length] of [[3, 17], [17.5, 10]]) {
      addStatic(new THREE.BoxGeometry(9.2, .18, length).translate(s * 8.8, .07, z), MAT.grass, { uv: .22, cast: false });
      for (const x of [4.1, 13.5]) bar(s * x, .13, z, .2, .26, length + .28, ivory);
      for (const side of [-1, 1]) bar(s * 8.8, .13, z + side * (length / 2 + .06), 9.3, .26, .16, ivory);
      for (let i = 0; i < 5; i++) bar(s * 5.26, .17, z + (i - 2) * length / 5, 1.58, .08, length / 5 - .045, 0xc8c6b8);
    }
    const end = s > 0 ? 46 : 41, ht = s > 0 ? 13 : 9;
    wing(s * 30, end, 14, ht, 30, MAT.cityA);
    for (const y of [4.1, 8, ht]) bar(s * 29.9, y, end, 14.8, .39, 30.7, ivory);
    for (const z of [-12, 0, 12]) {
      bar(s * 22.76, ht / 2, end + z, 1, ht, 1.2, navy);
      bar(s * 22.21, ht / 2, end + z, .17, ht, .6, teal);
    }
    panel('hospital', s * 22.04, 5, end - 12, 3.8, 4.2, -s * Math.PI / 2);
    for (const z of [4, 17, 47]) {
      const x = s * (z > 33 ? 14 : 5.92);
      bar(x, 2.59, z, .15, 5.18, .15, navy, true);
      bar(x - s * .38, 5.24, z, 1.02, .16, .28, navy);
      light(x - s * .55, 5.12, z, .6, .13, .25, 0xffe5af);
      for (const dir of [-1, 1]) panel('hospital', x - s * .54, 3.43, z + dir * .025, .97, 1.11, dir === 1 ? 0 : Math.PI);
      bar(x - s * .54, 4.02, z, 1.08, .08, .07, navy);
    }
  }

  // Emergency intake beyond the runout. Large red marquee for a readable
  // vanishing point, with a stepped roofline so the sky stays in the shot.
  wing(0, 70, 48, 8.4, 12, MAT.cityB);
  wing(15, 69, 13, 18, 9, MAT.cityA);
  bar(15, 12.5, 64.17, 5.9, 13.4, .8, navy);
  panel('hospital', 15, 14.26, 63.72, 5, 5.56);
  bar(0, 8.45, 64, 48.2, .42, .6, ivory);
  bar(0, 5.28, 59.6, 25, 1.05, 9.2, navy);
  bar(0, 6.11, 55.41, 25.2, 1.12, .88, red);
  bar(0, 5.94, 55, 16.3, 2.57, .84, ivory);
  panel('er', 0, 5.94, 54.53, 15.9, 2.27);
  light(0, 4.58, 55.03, 24.9, .15, .14, 0xffde9d);
  bar(0, .024, 60, 24.9, .05, 8.55, 0x384654);
  for (let k = -2; k <= 2; k++) {
    panel('doors', k * 4.1, 1.77, 63.86, 4.07, 3.54);
    light(k * 4.1, 4.69, 60, .3, .14, 5.7, 0xffffff);
  }
  for (const s of [-1, 1]) {
    bar(s * 10.6, 2.47, 56, 1.05, 4.95, .88, ivory);
    bar(s * 10.6, .44, 55.96, 1.17, .89, 1, red);
    bar(s * 17.8, 2, 63.63, 6, 4, .86, navy);
    panel(s > 0 ? 'one' : 'hospital', s * 17.8, 2.35, 63.13, s > 0 ? 3 : 2.2, 2.4);
    for (const x of [8, 12]) {
      bar(s * x, .58, 54.48, .25, 1.16, .25, gold);
      for (const y of [.75, .96]) bar(s * x, y, 54.48, .278, .09, .278, navy);
    }
    // Painted walkways from the ambulance to each parking row.
    for (let i = 0; i < 10; i++) paint(s * (2.02 + i * .75), 52, .42, 2.4, ivory);
    paint(s * 14.68, 40, .15, 32, gold);
  }

  // Air ambulance parked on the low roof. Stationary rotors keep its silhouette readable.
  const hx = -12.2, hy = 8.69, hz = 67;
  bar(hx, hy - .16, hz, 16, .32, 12, navy);
  for (const x of [hx - 7.7, hx + 7.7]) light(x, hy + .12, hz - 5.75, .24, .24, .24, 0xff4030);
  for (const dz of [-.92, .92]) {
    bar(hx, hy + .09, hz + dz, 5, .16, .22, navy);
    for (const dx of [-1.1, 1.1]) bar(hx + dx, hy + .62, hz + dz, .13, 1.1, .14, navy);
  }
  const cabin = (x, y, z, w, h, d, c) => draw(new THREE.SphereGeometry(1, 10, 6).scale(w, h, d).translate(hx + x, hy + y, hz + z), c);
  cabin(0, 1.88, 0, 3.24, 1.34, 1.37, ivory);
  cabin(1.42, 2.06, 0, 1.89, 1.05, 1.27, 0x112f46);
  bar(hx - .83, hy + 2.11, hz - 1.25, 1.26, 1, .28, navy);
  bar(hx - .3, hy + 1.3, hz - 1.16, 3.5, .35, .43, red);
  bar(hx - 4.55, hy + 2.41, hz, 5.4, .5, .44, red);
  bar(hx - 7, hy + 3.22, hz, .75, 2.23, .34, red);
  bar(hx - .43, hy + 3.22, hz, 2.73, .56, .87, red);
  bar(hx - .24, hy + 3.89, hz, .25, 1.05, .25, navy);
  for (const a of [.22, 1.79]) {
    draw(xf(new THREE.BoxGeometry(13.4, .12, .3), hx - .24, hy + 4.44, hz, 0, a), navy);
    draw(xf(new THREE.BoxGeometry(2.54, .14, .15), hx - 7, hy + 3.46, hz - .3, 0, 0, a), navy);
  }
}

function mercyMotorPool(kit, panel, ax, az) {
  const { bar, light, draw, navy, black, ivory, red, gold, teal } = kit;
  const silver = 0xbdcbd0, glass = 0x285068;
  const wheel = (x, y, z, r, s) => {
    // Tread, outward face and hub. Skip the hidden face inside the chassis.
    draw(xf(new THREE.CylinderGeometry(r, r, .26, 8, 1, true), x, y, z, 0, 0, Math.PI / 2), black);
    draw(xf(new THREE.CircleGeometry(r, 8), x + s * .13, y, z, 0, s * Math.PI / 2), black);
    draw(xf(new THREE.CircleGeometry(r * .59, 8), x + s * .14, y, z, 0, s * Math.PI / 2), silver);
  };
  const cab = az - 2.2, front = az - 3, body = az + .6;
  draw(Look.box(2.3, 2.04, 4.2).translate(ax, 1.48, body), ivory, true);
  bar(ax, .46, body, 2.22, .25, 4.14, navy);
  bar(ax, .88, body, 2.32, .31, 4.22, red);
  bar(ax, 1.1, body, 2.32, .06, 4.22, gold);
  bar(ax, 2.07, az - 1.55, 2.16, .58, .16, ivory);
  panel('ambulance', ax, 2.1, az - 1.65, 1.98, .36);

  // Set the windscreen back from the grille; bevel the painted pieces.
  draw(Look.box(2.13, .85, 1.64).translate(ax, .79, cab), ivory, true);
  bar(ax, .77, cab, 2.16, .18, 1.57, red);
  bar(ax, 1.485, cab + .225, 1.96, .64, 1.14, glass);
  draw(xf(new THREE.BoxGeometry(1.9, .66, .06), ax, 1.49, cab - .48, .23), navy);
  draw(xf(new THREE.BoxGeometry(.05, .66, .09), ax, 1.49, cab - .5, .23), silver);
  // Reflected sky along the sloping top of the windshield.
  draw(xf(new THREE.BoxGeometry(1.85, .12, .018), ax, 1.695, cab - .473, .23), 0x568fa6);
  bar(ax, 1.83, cab + .16, 2.07, .11, 1.3, ivory);
  bar(ax, .85, front - .045, 1.07, .46, .08, black);
  for (let i = 0; i < 4; i++) bar(ax, .68 + i * .112, front - .1, 1.02, .042, .04, silver);
  bar(ax, .49, front - .07, 2.23, .2, .19, silver);
  bar(ax, .5, front - .18, .42, .15, .05, navy);
  bar(ax, 2.56, az - 1.14, 1.94, .14, .36, black);
  for (const s of [-1, 1]) {
    for (const z of [cab + .07, az + 1.54]) wheel(ax + s * 1.06, .397, z, .41, s);
    bar(ax + s * .999, 1.477, cab + .49, .06, .63, .1, ivory);
    bar(ax + s * 1.087, 1.37, cab - .27, .22, .055, .06, navy);
    bar(ax + s * 1.188, 1.44, cab - .28, .12, .27, .17, navy);
    bar(ax + s * .78, .906, front - .033, .4, .28, .08, navy);
    light(ax + s * .77, .932, front - .078, .325, .136, .05, 0xffefbc);
    light(ax + s * .85, .812, front - .078, .17, .063, .05, 0xff931e);
    const lamp = s > 0 ? 0x4a8bff : 0xff3126;
    light(ax + s * .55, 2.65, az - 1.14, .77, .16, .32, lamp);
    light(ax + s * .94, 2.39, az - 1.53, .25, .12, .07, lamp);
    light(ax + s * .99, 1.24, body + 2.125, .18, .34, .08, 0xff3126);
    panel('ems', ax + s * 1.171, 1.78, body - .16, 3.29, .68, s * Math.PI / 2);
    bar(ax + s * .465, 1.51, body + 2.115, .89, 1.8, .05, ivory);
    bar(ax + s * .465, 1.93, body + 2.15, .66, .63, .04, navy);
    bar(ax + s * .465, .89, body + 2.15, .89, .33, .06, red);
  }
  // All six cars reuse the old footprints.
  for (let i = 0; i < 6; i++) {
    const x = i % 2 ? 11 : -11, z = 38 + Math.floor(i / 2) * 6;
    const color = [0xa82d2c, 0x296db0, ivory, teal, navy, 0xbc874e][i];
    draw(Look.box(1.8, .62, 4.1).translate(x, .62, z), color, true);
    bar(x, 1.11, z + .13, 1.57, .49, 2.4, glass);
    bar(x, 1.39, z + .13, 1.54, .09, 2.24, color);
    bar(x, .47, z - 2.08, 1.76, .14, .09, black);
    bar(x, .738, z - 2.08, .69, .22, .07, black);
    bar(x, 1.286, z - 1.085, 1.53, .084, .04, 0x51819b);
    for (const s of [-1, 1]) {
      bar(x + .79 * s, 1.12, z + .14, .07, .47, .09, color);
      bar(x + .59 * s, .74, z - 2.065, .41, .16, .06, ivory);
      bar(x + .61 * s, .76, z + 2.065, .48, .14, .06, red);
      for (const dz of [-1.3, 1.3]) wheel(x + s * .79, .3, z + dz, .31, s);
    }
  }
}
