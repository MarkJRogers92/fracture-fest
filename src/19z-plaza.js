// All civic glazing, emblems and street posters share one draw. Keep the atlas
// opaque and inset each UV island so its neighbours stay out of the mip chain.
function civicArt() {
  const map = makeTex(1024, 1024, g => {
    const rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const circle = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI); g.fill(); };
    const slab = (pts, c) => {
      g.fillStyle = c; g.beginPath();
      for (const [x, y] of pts) g.lineTo(x, y);
      g.closePath(); g.fill();
    };
    const ink = '#112841', cream = '#fff1ba', brass = '#eaae4a', aqua = '#21c6b7', coral = '#f3464c';
    const label = (text, x, y, size, colour, w) => {
      g.fillStyle = colour; g.font = '900 ' + size + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y, w);
    };
    rect(0, 0, 1024, 1024, ink);
    // Four recessed office bays. Alternate raised shades and lit interiors.
    for (let i = 0; i < 4; i++) {
      g.save(); g.translate(256 * i, 432);
      const warm = i === 1 || i === 3;
      const grad = g.createLinearGradient(0, 0, 0, 300);
      grad.addColorStop(0, warm ? '#ffdfa4' : '#4992a3'); grad.addColorStop(1, ink);
      rect(0, 0, 256, 300, grad);
      rect(0, 200, 256, 100, '#15324b');
      for (let x = 25; x < 230; x += 77) {
        rect(x, 163, 43, 48, '#223c4d'); rect(x + 2, 168, 39, 28, '#385164');
      }
      for (let y = 0; y < [62, 113, 165, 42][i]; y += 11) rect(0, y, 256, 8, warm ? '#f3ca91' : '#9cacaa');
      slab([[6, 298], [132, 2], [205, 2], [79, 298]], '#cafbff22');
      slab([[99, 298], [225, 2], [242, 2], [116, 298]], '#cafbff18'); g.restore();
    }
    // Transom and glass door interiors. Pull bars and nested lintels are geometry.
    const glass = g.createLinearGradient(0, 102, 0, 428);
    glass.addColorStop(0, '#68bbbd'); glass.addColorStop(.38, '#26526c'); glass.addColorStop(1, '#18273c');
    rect(0, 0, 640, 432, '#0d3d4b');
    for (let i = 0; i < 4; i++) {
      const x = i * 160;
      rect(x + 6, 107, 148, 303, glass);
      rect(x + 16, 127, 128, 5, cream);
      rect(x + 10, 254, 140, 10, '#8bbfbf');
      rect(x + 7, 395, 146, 26, brass);
      slab([[x + 7, 310], [x + 98, 107], [x + 146, 107], [x + 7, 372]], '#dff8ff26');
      circle(x + 80, 196, 26, '#e3dcc7'); circle(x + 80, 196, 22, '#326580');
      for (let j = -1; j <= 1; j++) rect(x + 76 + j * 10, 184 + 6 * Math.abs(j), 8, 24 - 6 * Math.abs(j), cream);
    }
    rect(10, 13, 620, 3, brass); rect(10, 90, 620, 3, brass);
    label('C I V I C   C E N T E R', 320, 54, 43, cream, 450);
    // Two screen-printed posters of the waterfront skyline.
    for (let i = 0; i < 2; i++) {
      g.save(); g.translate(640 + i * 192, 0);
      const base = i ? '#49297b' : '#07425e', sky = i ? coral : aqua;
      rect(0, 0, 192, 432, base);
      rect(0, 18, 192, 8, brass);
      label('CITY', 96, 72, 76, cream, 161); label('FEST', 96, 140, 76, cream, 161);
      rect(0, 187, 192, 132, sky);
      circle(96, 252, 59, '#ffca49');
      for (let j = 0; j < 8; j++) rect(0, 233 + j * 11, 192, 2 + j * 0.5, sky);
      for (const [j, h] of [54, 22, 70, 38, 56, 88, 62, 36].entries()) {
        rect(j * 24, 319 - h, 25, h, base);
        rect(j * 24 + 7, 316 - h, 9, h / 2, base);
        for (let k = 10; k < h - 4; k += 11) rect(j * 24 + 4, 319 - h + k, 7, 3, cream);
      }
      for (let j = 0; j < 4; j++) slab([[0, 352+j*20],[192,319+j*20],[192,332+j*20],[0,365+j*20]], [aqua,cream,brass,coral][j]);
      g.restore();
    }
    // Concession counters and the ribbed, brass-trimmed plinth of the clock.
    for (let i = 0; i < 3; i++) {
      const x = i * 256;
      rect(x, 732, 256, 104, [coral, '#9260b6', aqua][i]);
      for (let j = 0; j < 7; j++) {
        rect(x + j * 36, 732, 19, 104, '#141a5530');
        rect(x + j * 36 + 10, 740, 8, 8, cream);
      }
      label(['SODA', 'POPCORN', 'SWEETS'][i], x + 128, 791, 47, cream, 211);
    }
    for (let j = 0; j < 38; j++) rect(13 + 10 * j, 850, 4, 170, '#376471');
    rect(6, 857, 390, 6, brass); rect(6, 993, 390, 6, brass);
    circle(201, 925, 56, brass); circle(201, 925, 50, ink);
    for (let j = -1; j <= 1; j++) rect(192 + j * 21, 896 + 18 * Math.abs(j), 17, 58 - 18 * Math.abs(j), cream);
    // Wall clock. Its gold ticks and hands are legible against the skyline at the launch point.
    g.save(); g.translate(896, 876);
    for (const [r, colour] of [[124, brass], [116, ink], [108, cream]]) circle(0, 0, r, colour);
    for (let i = 0; i < 12; i++) { rect(-5, -102, 10, i % 3 ? 12 : 22, ink); g.rotate(Math.PI / 6); }
    g.rotate(-1); rect(-8, -61, 16, 67, ink); g.rotate(2.1); rect(-6, -87, 12, 95, ink); circle(0, 0, 11, coral);
    g.restore();
  });
  map.image.dataset.venue = 'civic';
  const art = std(0xffffff, .62, .04, { ...INK_DEPTH, map, emissive: 0xffffff, emissiveMap: map });
  Lighting.register(art);
  return (x, y, z, w, h, [u, v, tw, th], yaw = 0) => {
    const plane = new THREE.PlaneGeometry(w, h), uv = plane.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (u + 4 + uv.getX(i) * (tw - 8)) / 1024, 1 - (v + 4 + (1 - uv.getY(i)) * (th - 8)) / 1024);
    addStatic(xf(plane, x, y, z, 0, yaw), art, { cast: false });
  };
}

// City Fest occupies the far square behind the flower wall. The pylons,
// banners and pavilions share the plaza's metal and painted geometry buckets.
function civicFair(panel) {
  const box = (x, y, z, w, h, d, m) => addStatic(xf(new THREE.BoxGeometry(w, h, d), x, y, z), m);
  for (const s of [-1, 1]) {
    // Double-sided printed banners clamped to the existing lamp posts.
    for (const [poleX, baseY, z] of [[4.4, TOP_Y, -8], [5.2, 0, 9], [5.2, 0, 18.5]]) {
      const x = s * (poleX + .59), b = s < 0 ? 640 : 832;
      const print = z < 0 ? [b, 0, 192, 432] : [b + 43, 184, 106, 248];
      for (const h of [1.49, 3.85]) box(x, baseY + h, z, 1.22, .05, .06, MAT.darkMetal);
      for (const side of [-1, 1]) panel(x, baseY + 2.67, z + side * .01, 1, 2.34, print, side > 0 ? 0 : Math.PI);
    }
    // The launch apron follows the stair width and leaves the aiming line clear.
    for (const [x, w, mat] of [[3.24, .08, MAT.paint], [3.4, .18, MAT.darkMetal]]) {
      box(x * s, TOP_Y + .009, -13.8, w, .006, 15.42, mat);
    }
    for (let i = 0; i < 3; i++) {
      const x = s * (7.2 + i * 4.85), cloth = i === 1 ? MAT.paint : MAT.red;
      box(x, 1.35, 33, 4.5, 2.7, 3.6, MAT.darkMetal);
      box(x, .55, 31.16, 4.45, 1.1, .18, cloth);
      box(x, 1.12, 31.1, 4.55, .12, .46, MAT.white);
      panel(x, .59, 31.06, 3, .95, [256 * i, 732, 256, 104], Math.PI);
      for (let j = -3; j <= 3; j++) box(x + .38 * j, 1.39, 31.08, .25, .42, .22, j % 2 ? cloth : MAT.white);
      for (const dx of [-2.1, 2.1]) box(x + dx, 1.9, 31, .12, 1.66, .12, MAT.white);
      addStatic(xf(new THREE.ConeGeometry(3.32, 1.75, 4), x, 3.55, 33, 0, Math.PI / 4), cloth);
      for (let j = -4; j <= 4; j++) box(x + .51 * j, 2.53, 30.66, .51, .36, .08, j % 2 ? MAT.white : cloth);
    }
  }
  // Stepped clock pavilion on the square's centre line.
  for (const [h, w, d, m] of [[1, 2.7, 2, MAT.darkMetal], [2.03, 2.9, .14, MAT.paint], [3.69, 3, 3.2, MAT.darkMetal],
    [5.34, 3.45, .16, MAT.paint], [5.6, 3, .38, MAT.darkMetal]]) box(0, h, 32, w, d, w, m);
  for (const [x, z, yaw] of [[0, -1.36, Math.PI], [1.36, 0, Math.PI / 2], [-1.36, 0, -Math.PI / 2]])
    panel(x, 1, 32 + z, 2.68, 1.92, [0, 840, 400, 184], yaw);
  for (const [x, z, yaw] of [[0, -1.51, Math.PI], [1.51, 0, Math.PI / 2], [-1.51, 0, -Math.PI / 2]])
    panel(x, 3.7, 32 + z, 2.8, 2.8, [768, 748, 256, 256], yaw);
  addStatic(xf(new THREE.ConeGeometry(2.25, 1.85, 4), 0, 6.71, 32, 0, Math.PI / 4), MAT.darkMetal);
  addStatic(xf(new THREE.SphereGeometry(.19, 10, 8), 0, 7.67, 32), MAT.paint);
}
