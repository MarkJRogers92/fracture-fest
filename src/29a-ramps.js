// ---------- Road trip ramps ----------
// One launch ramp shape, seventeen builds. A design paints the deck, dresses the edges and colours the sides.
// Artwork only: Roadshow owns the deck mesh, every collider, and where the chevrons and the title sit.
const RampArt = (() => {
  const W = 512, H = 2048, M = W / 7;                 // the deck is 7 m wide, so M is pixels per metre
  const css = c => typeof c === 'string' ? c : '#' + c.toString(16).padStart(6, '0');
  const TAU = Math.PI * 2;

  // ---- brushes: (g canvas, r seeded random)
  const fill = (g, c, x = 0, y = 0, w = W, h = H) => { g.fillStyle = css(c); g.fillRect(x, y, w, h); };
  function grain(g, r, n, colours, lo = 1, hi = 3) {
    for (let i = 0; i < n; i++) { g.fillStyle = colours[i % colours.length]; const s = lo + r() * (hi - lo); g.fillRect(r() * W, r() * H, s, s); }
  }
  function cloud(g, r, n, colour, lo, hi) {
    for (let i = 0; i < n; i++) {
      const x = r() * W, y = r() * H, s = lo + r() * (hi - lo), f = g.createRadialGradient(x, y, 0, x, y, s);
      f.addColorStop(0, colour); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(x - s, y - s, 2 * s, 2 * s);
    }
  }
  // boards across (or along) the deck, each its own shade, with a dark gap and nail heads
  function boards(g, r, colours, size, { along = false, gap = '#1a0f0a99', nails = '#00000066', length = 0 } = {}) {
    const wide = along ? W : H, run = along ? H : W;
    for (let a = 0, i = 0; a < wide; a += size, i++) {
      const joints = length ? [(i * .37 % 1) * length] : [];
      while (length && joints.at(-1) + length < run) joints.push(joints.at(-1) + length);
      const cuts = [0, ...joints, run];
      for (let j = 0; j + 1 < cuts.length; j++) {
        const b = cuts[j], l = cuts[j + 1] - b, at = (x, y, w, h) => along ? g.fillRect(x, y, w, h) : g.fillRect(y, x, h, w);
        g.fillStyle = css(colours[Math.floor(r() * colours.length)]); at(a, b, size, l);
        for (let k = 0; k < 5; k++) { g.fillStyle = k % 2 ? '#ffffff0e' : '#2a120012'; at(a + r() * size, b, 1 + r() * 2.5, l); }
        g.fillStyle = gap; at(a, b, 2.5, l); at(a, b, size, 2.5);
        g.fillStyle = nails; for (const n of [10, l - 13]) { at(a + size * .24, b + n, 4, 4); at(a + size * .74, b + n, 4, 4); }
      }
    }
  }
  const edges = (g, colour, x, w) => { fill(g, colour, x, 0, w); fill(g, colour, W - x - w, 0, w); };
  const lines = (g, colour, width, points) => {
    g.strokeStyle = css(colour); g.lineWidth = width; g.beginPath();
    points.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
  };
  const disc = (g, colour, x, y, r) => { g.fillStyle = css(colour); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  const hoop = (g, colour, width, x, y, r, a = 0, b = TAU) => { g.strokeStyle = css(colour); g.lineWidth = width; g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
  function star(g, colour, x, y, r, turn = 0) {
    g.fillStyle = css(colour); g.beginPath();
    for (let i = 0; i < 10; i++) { const a = turn + i * Math.PI / 5 - Math.PI / 2, s = i % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); }
    g.closePath(); g.fill();
  }
  const words = (g, colour, text, x, y, size, turn = 0, font = 'Bungee') => {
    g.save(); g.translate(x, y); g.rotate(turn); g.fillStyle = css(colour); g.textAlign = 'center'; g.font = size + 'px ' + font; g.fillText(text, 0, 0); g.restore();
  };

  // ---- edges: one call per metre and side. Kept inside the height of the curb collider.
  // e: { s side, x, y mid height, z, rot, len, i metre index, put, a accent, t trim }
  const slab = (e, c, w = .18, h = .37, dy = 0, lit = false) => e.put(xf(new THREE.BoxGeometry(w, h, e.len), e.x, e.y + .1 + dy, e.z, e.rot), c, lit);
  const pipe = (e, c, r, dy = 0, lit = false, n = 8) => e.put(xf(new THREE.CylinderGeometry(r, r, e.len, n).rotateX(Math.PI / 2), e.x, e.y + dy, e.z, e.rot), c, lit);
  const knob = (e, c, r, dy, dz = 0, lit = false, dx = 0) => e.put(new THREE.IcosahedronGeometry(r, 1).translate(e.x + dx, e.y + dy - dz * Math.tan(e.rot), e.z + dz), c, lit);
  const stake = (e, c, w, h, dz = 0, dy = 0) => e.put(new THREE.BoxGeometry(w, h, w).translate(e.x, e.y + dy - dz * Math.tan(e.rot) + h / 2 - .1, e.z + dz), c);
  const bulbs = (e, base, glow, other = glow) => { slab(e, base, .22, .34); for (const d of [-.25, .25]) knob(e, d < 0 ? glow : other, .075, .31, d, true); };

  const designs = {
    // moulded slide: water runs down the middle and foams along the walls
    splash: { rough: .2, side: [0x0e6f97, 0x1181a8], ink: '#ffffff', mark: '#f5ff9a',
      paint(g, r) {
        fill(g, 0x18a5c9);
        for (let y = 0; y < H; y += 146) { fill(g, '#0b7ea44d', 0, y, W, 5); fill(g, '#c9fbff40', 0, y + 5, W, 3); }
        for (let i = 0; i < 90; i++) {
          const x = 40 + r() * (W - 80), y = r() * H, l = 90 + r() * 260, b = 6 + r() * 14;
          g.strokeStyle = i % 3 ? '#d8fdff38' : '#06719a40'; g.lineWidth = 2 + r() * 5; g.beginPath(); g.moveTo(x, y);
          g.bezierCurveTo(x + b, y + l * .3, x - b, y + l * .6, x + b * .4, y + l); g.stroke();
        }
        for (let i = 0; i < 620; i++) { const side = i % 2, d = r() * r() * 52; disc(g, r() < .5 ? '#ffffffb0' : '#d5fbff80', side ? d : W - d, r() * H, 2 + r() * 7); }
      },
      edge(e) { pipe(e, [0xff7049, 0xffffff][e.i % 2], .2, .13, false, 12); } },

    // hand-painted fairground boards
    midway: { rough: .72, bump: .02, side: [0xb3283f, 0xf3e3c0], ink: '#fff4d2', mark: '#ffd44d',
      paint(g, r) {
        boards(g, r, [0xa52c43, 0xb0324a, 0x9b2840, 0xa93650], 40);
        for (const s of [0, 1]) for (let i = 0; i < 28; i++) { g.fillStyle = i % 2 ? '#f0dfb8' : '#1b8c93'; g.beginPath(); const x = s ? W : 0, d = s ? -58 : 58, y = i * 74; g.moveTo(x, y); g.lineTo(x + d, y + 37); g.lineTo(x, y + 74); g.fill(); }
        for (let i = 0; i < 9; i++) for (const s of [-1, 1]) star(g, '#f7d27a', W / 2 + s * 138, 170 + i * 216, 19, s * .2);
        grain(g, r, 7000, ['#fff2d214', '#2b06101f']);
      },
      edge(e) { bulbs(e, e.i % 2 ? 0xe9d6a4 : 0x1b8c93, 0xffe07a, 0xfff6d8); } },

    // mown felt with a painted tee box
    putt: { rough: .96, side: [0x6d4629, 0x7a5030], ink: '#f7ffe9', mark: '#f9e27a',
      paint(g, r) {
        for (let y = 0, i = 0; y < H; y += 128, i++) fill(g, i % 2 ? 0x3f9b46 : 0x4bab50, 0, y, W, 128);
        grain(g, r, 26000, ['#eaffb01c', '#0b3a1426', '#8fe06a22'], 1, 3);
        edges(g, '#f4f7e2', 38, 9);
        lines(g, '#f4f7e2', 8, [[120, 1500], [392, 1500], [392, 1690], [120, 1690], [120, 1500]]);
        for (const x of [180, 256, 332]) disc(g, '#f4f7e2', x, 1595, 12);
        hoop(g, '#f4f7e2', 7, W / 2, 1140, 92); disc(g, '#123a1c', W / 2, 1140, 24);
      },
      edge(e) { slab(e, e.i % 2 ? 0x8b5a34 : 0x99663c, .26, .3, .02); if (e.i % 4 === 0) stake(e, 0xf6f0dc, .16, .48); } },

    // casino baize: a betting layout on the way to the chips
    royal: { rough: .93, side: [0x5b1b2c, 0x6a2033], ink: '#ffe9a8', mark: '#ffc95a',
      paint(g, r) {
        fill(g, 0x0f7a55); cloud(g, r, 40, 'rgba(120,255,190,.08)', 60, 220); grain(g, r, 24000, ['#d2ffe014', '#02241a24'], 1, 2.5);
        edges(g, '#e2b04e', 34, 7); edges(g, '#e2b04e88', 47, 2.5);
        for (let i = 0; i < 24; i++) for (const s of [0, 1]) {
          const x = s ? W - 92 : 58, y = 30 + i * 85, n = (i * 17 + s * 11) % 36 + 1;
          fill(g, (i + s) % 2 ? 0xb4233a : 0x15171f, x, y, 34, 62); words(g, '#fff3d6', n, x + 25, y + 31, 22, Math.PI / 2);
        }
        for (const [y, t] of [[1100, 'PAYS 3 TO 2'], [1560, 'NO REFUNDS']]) { g.save(); g.translate(W / 2, y + 180); g.fillStyle = '#ffe9a8'; g.textAlign = 'center'; g.font = '30px Bungee'; for (let i = 0; i < t.length; i++) { g.save(); g.rotate((i - (t.length - 1) / 2) * .13); g.fillText(t[i], 0, -170); g.restore(); } g.restore(); }
      },
      edge(e) { slab(e, 0x5c2417, .26, .3, .02); pipe(e, 0xffc95a, .055, .33); if (e.i % 2) knob(e, 0xffe39a, .085, .34, 0, true); } },

    // a strip of film, counting down to the jump
    cinema: { rough: .55, side: [0x16141c, 0x211d2a], ink: '#fff0cf', mark: '#ffbd4d',
      paint(g, r) {
        fill(g, 0x15131a);
        for (let y = 14; y < H; y += 44) for (const x of [16, W - 46]) { g.fillStyle = '#e9dcc0'; g.beginPath(); g.roundRect(x, y, 30, 24, 6); g.fill(); }
        for (let i = 0; i < 8; i++) {
          const y = 8 + i * 256, cx = W / 2, cy = y + 120;
          const f = g.createRadialGradient(cx, cy, 20, cx, cy, 250); f.addColorStop(0, '#a58d6b'); f.addColorStop(1, '#6b5a4a');
          g.fillStyle = f; g.fillRect(64, y, W - 128, 240);
          g.fillStyle = '#4e40357a'; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, 240, -Math.PI / 2, -Math.PI / 2 + .7 + i * .7); g.closePath(); g.save(); g.beginPath(); g.rect(64, y, W - 128, 240); g.clip();
          g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, 260, -Math.PI / 2, -Math.PI / 2 + .7 + i * .7); g.closePath(); g.fill(); g.restore();
          lines(g, '#2b221c', 3, [[64, cy], [W - 64, cy]]); lines(g, '#2b221c', 3, [[cx, y], [cx, y + 240]]);
          hoop(g, '#f5e7c8', 6, cx, cy, 104); hoop(g, '#f5e7c8', 4, cx, cy, 88);
          if (i !== 3) words(g, '#1d1713', i + 1, cx, cy + 46, 128);
        }
        for (let i = 0; i < 60; i++) lines(g, '#fff6e020', 1 + r() * 2, [[64 + r() * 384, r() * H], [64 + r() * 384, r() * H]].map((p, k, all) => [all[0][0], p[1]]));
        grain(g, r, 6000, ['#fff4d818', '#00000030']);
      }, title: '#1d1713', plate: '#ffbd4d',
      edge(e) { bulbs(e, 0x8f1d32, 0xffd98a); } },

    // the good tablecloth
    picnic: { rough: .92, side: [0x8b5f3a, 0x986a42], ink: '#ffffff', mark: '#ffd24a', plate: '#b72c33',
      paint(g, r) {
        const s = W / 14; fill(g, 0xe9e0cd);
        for (let y = 0; y < H; y += s * 2) fill(g, '#c9343a8c', 0, y, W, s);
        for (let x = 0; x < W; x += s * 2) fill(g, '#c9343a8c', x, 0, s, H);
        for (let i = 0; i < H; i += 4) fill(g, i % 8 ? '#ffffff10' : '#4d101014', 0, i, W, 2);
        for (const [x, y, d] of [[118, 1180, 52], [388, 1470, 60], [150, 1810, 48]]) { disc(g, '#f7f3e6', x, y, d); hoop(g, '#c7bda6', 3, x, y, d * .68); disc(g, d > 55 ? '#c98a4b' : '#8a4a2d', x, y, d * .5); }
        grain(g, r, 6000, ['#ffffff1c', '#50141418']);
      },
      edge(e) { slab(e, 0xf2ead6, .07, .1, -.03); slab(e, 0xf2ead6, .07, .08, .15); for (const d of [-.36, -.12, .12, .36]) stake(e, 0xfaf4e4, .1, .52, d); } },

    // the receipt is longer than the ramp
    superstore: { rough: .8, side: [0xc22a38, 0xd23443], ink: '#ffffff', mark: '#e0263a', plate: '#e0263a',
      paint(g, r) {
        fill(g, 0xd9d3c4); cloud(g, r, 30, 'rgba(120,104,80,.10)', 60, 200); edges(g, '#ffe21f', 0, 30); edges(g, '#1f2432', 30, 5);
        const goods = ['TV 65IN', 'TV 75IN', 'TV 85IN', 'AIR FRYER', 'BLENDER', 'TOASTER', 'SOCKS X24', 'DRONE', 'ICE PACK', 'BANDAGES', 'CRUTCHES', 'NECK BRACE'];
        g.fillStyle = '#23283a'; g.font = '700 30px "Courier New", monospace';
        for (let y = 60, i = 0; y < H - 40; y += 44, i++) {
          if (y > 760 && y < 900) continue;
          if (i % 11 === 10) { g.fillRect(60, y - 14, W - 120, 4); continue; }
          g.textAlign = 'left'; g.fillText(goods[i * 5 % goods.length], 62, y); g.textAlign = 'right'; g.fillText((9 + (i * 37) % 290) + '.99', W - 62, y);
        }
        fill(g, 0xd9d3c4, 100, 1290, 312, 170); g.fillStyle = '#23283a'; for (let x = 112; x < 396;) { const b = 3 + r() * 9; g.fillRect(x, 1304, b, 140); x += b + 3 + r() * 8; }
      },
      edge(e) { slab(e, 0xf4f1e8, .16, .34); if (e.i % 2) e.put(xf(new THREE.BoxGeometry(.2, .24, .56), e.x, e.y + .12, e.z, e.rot), e.i % 4 === 1 ? 0xffe21f : 0xe0263a); } },

    // marble steps under a red runner
    court: { rough: .34, side: [0xcdbfae, 0xd9ccbb], ink: '#ffdf9c', mark: '#f0c46c',
      paint(g, r) {
        fill(g, 0xcfc3b4);
        for (let i = 0; i < 46; i++) {
          let x = r() * W, y = r() * H; g.strokeStyle = i % 3 ? '#8d7f7630' : '#6f625c55'; g.lineWidth = 1 + r() * 3; g.beginPath(); g.moveTo(x, y);
          for (let k = 0; k < 7; k++) { x += (r() - .35) * 90; y += (r() - .3) * 100; g.lineTo(x, y); } g.stroke();
        }
        for (let y = 0; y < H; y += 128) { fill(g, '#6d605a88', 0, y, W, 4); fill(g, '#ffffff55', 0, y + 4, W, 3); }
        fill(g, 0x8c1f31, 86, 0, W - 172); for (let y = 0; y < H; y += 128) { fill(g, '#3d081455', 86, y - 8, W - 172, 14); fill(g, '#ff9a9a20', 86, y + 8, W - 172, 12); }
        edges(g, '#dfab4d', 98, 9); edges(g, '#dfab4d', 114, 3);
      },
      edge(e) { slab(e, 0xe9ddcc, .3, .09, .17); slab(e, 0xd6c9b7, .3, .08, -.12); for (const d of [-.25, .25]) e.put(new THREE.CylinderGeometry(.07, .09, .24, 8).translate(e.x, e.y + .12 - d * Math.tan(e.rot), e.z + d), 0xf2e8da); } },

    // laid teak with white caulking
    cruise: { rough: .5, bump: .014, side: [0xf1f4f2, 0xe2e8e8], ink: '#ffffff', mark: '#ffffff', plate: '#15497d',
      paint(g, r) {
        boards(g, r, [0xb9783f, 0xc28348, 0xb07038, 0xc98d52], 32, { along: true, gap: '#f1e6cf', nails: '#5b2f1555', length: 520 });
        edges(g, '#15497d', 0, 46); edges(g, '#f4f1e6', 46, 9);
        hoop(g, '#f4f1e6', 12, W / 2, 1180, 128); words(g, '#f4f1e6', 'H', W / 2, 1226, 128);
        grain(g, r, 5000, ['#fff2d818', '#3b190820']);
      },
      edge(e) { pipe(e, 0xf7f7f2, .05, .3); pipe(e, 0xf7f7f2, .035, .12); if (e.i % 2) stake(e, 0xf7f7f2, .09, .46); if (e.i % 6 === 3) e.put(new THREE.TorusGeometry(.2, .07, 6, 14).rotateY(Math.PI / 2).translate(e.x - e.s * .02, e.y + .16, e.z), 0xf24c42); } },

    // lace runner and everyone's petals
    wedding: { rough: .86, side: [0xd9809c, 0xe493ad], ink: '#b3415f', mark: '#d9728f',
      paint(g, r) {
        fill(g, 0xd68aa2); grain(g, r, 6000, ['#ffffff16', '#6b1f3814']);
        fill(g, 0xefe2da, 76, 0, W - 152);
        for (let y = 0; y < H; y += 38) for (const x of [76, W - 76]) { disc(g, '#efe2da', x, y + 19, 21); hoop(g, '#d9728f88', 2.5, x, y + 19, 13); disc(g, '#d68aa2', x, y + 19, 4); }
        for (let y = 24; y < H; y += 64) for (let x = 128; x < W - 100; x += 64) { hoop(g, '#d3b5ae66', 2, x + (y / 64 & 1) * 32, y, 15); hoop(g, '#d3b5ae66', 2, x + (y / 64 & 1) * 32, y, 7); }
        for (let i = 0; i < 230; i++) { g.save(); g.translate(r() * W, r() * H); g.rotate(r() * TAU); g.fillStyle = ['#e4607f', '#f08fa6', '#c94468', '#ffd0d8'][i % 4]; g.beginPath(); g.ellipse(0, 0, 5 + r() * 6, 9 + r() * 7, 0, 0, TAU); g.fill(); g.restore(); }
      },
      edge(e) { slab(e, 0xf6e9dd, .14, .26, -.02); for (const d of [-.3, .02, .32]) knob(e, [0xe4607f, 0xffd0d8, 0xffdd92][(e.i + Math.round(d * 3) + 3) % 3], .13, .24, d); knob(e, 0x5d9a58, .1, .16, .16, false, -e.s * .08); } },

    // dirt street with wagon ruts and spike tape
    studio: { rough: .95, side: [0x7b4a2c, 0x885433], ink: '#fff3d8', mark: '#fff3d8', plate: '#1d1c22',
      paint(g, r) {
        fill(g, 0xa8764a); cloud(g, r, 70, 'rgba(96,52,24,.20)', 40, 190); cloud(g, r, 60, 'rgba(255,214,150,.16)', 40, 170);
        for (const x of [128, 384]) for (const d of [-13, 0, 13]) { g.strokeStyle = d ? '#d8a36c80' : '#5f361c'; g.lineWidth = d ? 6 : 17; g.beginPath(); for (let y = 0; y <= H; y += 32) g.lineTo(x + d + Math.sin(y * .006 + x) * 10, y); g.stroke(); }
        for (let i = 0; i < 26; i++) { const x = 170 + r() * 170, y = r() * H; hoop(g, '#5f361c90', 7, x, y, 12, .6, 5.6); }
        grain(g, r, 15000, ['#ffe1ae24', '#4a240f30', '#7d5030'], 1, 4);
        for (const [x, y, c] of [[196, 1260, '#33c8f2'], [316, 1330, '#ff5b8e'], [240, 1660, '#d6f23a']]) { g.save(); g.translate(x, y); g.rotate(.2); fill(g, c, -26, -5, 52, 10); fill(g, c, -5, -26, 10, 52); g.restore(); }
      },
      edge(e) { pipe(e, 0x9a6238, .075, .28); pipe(e, 0x8a552f, .06, .06); if (e.i % 2) e.put(new THREE.CylinderGeometry(.09, .1, .56, 7).translate(e.x, e.y + .14, e.z), 0x6f4326); } },

    // sheets of ply, screwed down in a hurry
    site: { rough: .84, side: [0x8d8f92, 0x9b9da0], ink: '#20242e', mark: '#e4571b',
      paint(g, r) {
        const tones = ['#c39a63', '#cba46d', '#b88f58', '#d0ab76'];
        for (let y = 0, i = 0; y < H; y += 256, i++) for (let k = -1; k < 2; k++) {
          const x = k * 341 + (i % 2) * 170; g.fillStyle = tones[Math.floor(r() * 4)]; g.fillRect(x, y, 341, 256);
          for (let n = 0; n < 16; n++) { g.strokeStyle = n % 2 ? '#8f64331f' : '#fff0cc1c'; g.lineWidth = 2 + r() * 5; g.beginPath(); const yy = y + r() * 256; g.moveTo(x, yy); g.bezierCurveTo(x + 110, yy + r() * 30, x + 230, yy - r() * 30, x + 341, yy); g.stroke(); }
          for (const sx of [14, 170, 327]) for (const sy of [14, 128, 242]) disc(g, '#4e402fb0', x + sx, y + sy, 4);
          fill(g, '#3d2c1acc', x, y, 3, 256); fill(g, '#3d2c1acc', x, y, 341, 3);
        }
        g.save(); for (const x of [0, W - 40]) for (let i = -1; i < 60; i++) { g.fillStyle = i % 2 ? '#f7b21c' : '#20222a'; g.beginPath(); g.moveTo(x, i * 40); g.lineTo(x + 40, i * 40 - 26); g.lineTo(x + 40, i * 40 + 14); g.lineTo(x, i * 40 + 40); g.fill(); } g.restore();
        words(g, '#e4571b', 'THIS WAY UP', W / 2, 1250, 44, -.05); lines(g, '#e4571b', 7, [[150, 1290], [362, 1278]]); words(g, '#2f6fb0', '2.4 M', 140, 1580, 34, -.4); words(g, '#2f6fb0', 'CUT', 372, 1760, 40, .25);
        grain(g, r, 6000, ['#fff0cc20', '#3d2a1426']);
      },
      edge(e) { pipe(e, 0xffb21e, .055, .3); pipe(e, 0xffb21e, .04, .1); if (e.i % 2) { e.put(new THREE.CylinderGeometry(.055, .055, .54, 8).translate(e.x, e.y + .13, e.z), 0xaeb6bc); knob(e, 0xf5631d, .085, .3); } } },

    // herringbone drive, freshly swept
    village: { rough: .88, bump: .018, side: [0xe7c49c, 0xdcb68d], ink: '#fff8e2', mark: '#fff1b8',
      paint(g, r) {
        fill(g, 0x8b5a45); const b = 32, tones = ['#c77b5a', '#d08a67', '#bb6e50', '#d99a76', '#c4805f'];
        for (let y = -2; y * b < H + b; y++) for (let x = -2; x * b < W + b; x++) {
          const k = ((x - y) % 4 + 4) % 4; g.fillStyle = tones[Math.floor(r() * 5)];
          if (k === 0) g.fillRect(x * b + 1.5, y * b + 1.5, b * 2 - 3, b - 3); else if (k === 2) g.fillRect(x * b + 1.5, y * b + 1.5, b - 3, b * 2 - 3);
        }
        edges(g, '#efe0c0', 26, 24); for (let y = 0; y < H; y += 64) { fill(g, '#8b5a45', 26, y, 24, 3); fill(g, '#8b5a45', W - 50, y, 24, 3); }
        grain(g, r, 8000, ['#ffe9d01c', '#421c1024']);
      },
      edge(e) { slab(e, 0xefe0c0, .24, .12, -.07); for (const d of [-.3, 0, .3]) knob(e, [0x5b9f45, 0x6cb04c, 0x4e8f3f][(e.i + Math.round(d * 4) + 4) % 3], .2, .15, d); if (e.i % 3 === 0) knob(e, 0xff8f9c, .08, .34, .15, false, -e.s * .1); } },

    // damask runner on dark oak
    funeral: { rough: .82, side: [0x3f2622, 0x4a2d27], ink: '#ffe3a6', mark: '#e6bd68',
      paint(g, r) {
        boards(g, r, [0x5a372c, 0x643f32, 0x523126], 44, { along: true, length: 600 });
        fill(g, 0x5e3f92, 74, 0, W - 148);
        for (let y = 0, i = 0; y < H + 90; y += 90, i++) for (let k = 0; k < 4; k++) {
          const x = 130 + k * 96 - (i % 2) * 48; if (x < 90 || x > W - 90) continue;
          for (const [a, l] of [[0, 32], [1.05, 21], [-1.05, 21], [Math.PI, 26], [2.2, 17], [-2.2, 17]]) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#a387d655'; g.beginPath(); g.ellipse(0, -l * .6, l * .27, l * .62, 0, 0, TAU); g.fill(); g.restore(); }
          disc(g, '#e6bd6866', x, y, 5);
        }
        edges(g, '#d8a94e', 84, 8); edges(g, '#d8a94e', 98, 2.5); for (let y = 0; y < H; y += 9) for (const x of [66, W - 76]) fill(g, '#d8a94e', x, y, 10, 4);
        grain(g, r, 7000, ['#f4dcff12', '#1b082626']);
      },
      edge(e) { slab(e, 0x5a372c, .22, .28); pipe(e, 0xe6bd68, .05, .32); if (e.i % 3 === 0) { e.put(new THREE.CylinderGeometry(.07, .1, .2, 8).translate(e.x, e.y + .32, e.z), 0xe6bd68); knob(e, 0xffd27a, .06, .47, 0, true); } } },

    // tread plate, patched with whatever was lying around
    scrapyard: { rough: .6, metal: .08, bump: .012, side: [0x6e4630, 0x5d4a44], ink: '#fff0c8', mark: '#ffc631',
      paint(g, r) {
        const tones = ['#a8a199', '#978f88', '#b4896a', '#a09890', '#b9794d', '#879aa2'];
        for (let y = 0, i = 0; y < H; y += 205, i++) for (let k = 0; k < 2; k++) {
          const x = k * 256 + (k ? (i % 2) * 60 : 0), w = k ? W - x : 256 + (i % 2) * 60; fill(g, tones[Math.floor(r() * 6)], x, y, w, 205);
          g.save(); g.beginPath(); g.rect(x, y, w, 205); g.clip();
          for (let a = 0; a < 9; a++) for (let b = 0; b < 12; b++) { g.save(); g.translate(x + b * 28 + 12, y + a * 24 + 12); g.rotate((a + b) % 2 ? .8 : -.8); fill(g, '#e6ddcf4a', -8, -3, 16, 3); fill(g, '#2c22204a', -8, 0, 16, 3); g.restore(); }
          g.restore(); fill(g, '#3b2a22', x, y, w, 5); fill(g, '#3b2a22', x, y, 5, 205); for (let n = 18; n < w; n += 46) { disc(g, '#3b2a22', x + n, y + 17, 6); disc(g, '#c9b9a4', x + n - 1, y + 16, 3.5); }
        }
        cloud(g, r, 60, 'rgba(160,74,28,.34)', 20, 120); cloud(g, r, 24, 'rgba(24,18,22,.35)', 20, 80);
        for (let i = 0; i < 26; i++) lines(g, '#efe6d833', 1.5, [[r() * W, r() * H], [r() * W, r() * H]].map((p, k, a) => k ? [a[0][0] + r() * 40 - 20, a[0][1] + 120] : p));
      },
      edge(e) { for (const d of [-.25, .25]) e.put(new THREE.TorusGeometry(.2, .095, 5, 12).rotateY(Math.PI / 2).translate(e.x, e.y + .13 - d * Math.tan(e.rot), e.z + d), (e.i * 2 + (d > 0)) % 5 ? 0x2b2b30 : (e.i % 2 ? 0xffc631 : 0xe45131)); } },

    // groomed snow, one set of tracks
    lodge: { rough: .9, bump: .02, side: [0xcfe3ef, 0xbfd8e8], ink: '#ffffff', mark: '#e23440', plate: '#1a5aa6',
      paint(g, r) {
        fill(g, 0xd7e4ec); for (let x = 0; x < W; x += 9) { fill(g, '#9dbdd38c', x, 0, 3); fill(g, '#ffffff66', x + 4, 0, 2); }
        cloud(g, r, 40, 'rgba(140,184,214,.26)', 40, 170); cloud(g, r, 40, 'rgba(255,255,255,.34)', 40, 150);
        for (const s of [-15, 15]) { for (const [c, w] of [['#7fa6c4', 13], ['#ffffffa0', 3]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let y = 0; y <= H; y += 24) g.lineTo(W / 2 + s + (w < 5 ? 8 : 0) + Math.sin(y * .0075) * 118, y); g.stroke(); } }
        edges(g, '#1a5aa6', 18, 11);
        grain(g, r, 6000, ['#ffffffa0', '#7ba7c730'], 1, 3);
      },
      edge(e) { for (const [d, q] of [[-.28, .22], [.06, .26], [.36, .2]]) knob(e, e.i % 2 ? 0xf2f8fb : 0xe3eff6, q, .08, d); if (e.i % 4 === 1) { e.put(new THREE.CylinderGeometry(.035, .035, .62, 6).translate(e.x, e.y + .3, e.z), e.i % 8 === 1 ? 0xe23440 : 0x1a5aa6); e.put(new THREE.BoxGeometry(.03, .2, .34).translate(e.x, e.y + .5, e.z + .17), e.i % 8 === 1 ? 0xe23440 : 0x1a5aa6); } } },

    // the moon, to scale
    museum: { rough: .94, side: [0x4d5270, 0x595f80], ink: '#ffffff', mark: '#44ffda', plate: '#232a55',
      paint(g, r) {
        fill(g, 0x8d90a3); cloud(g, r, 60, 'rgba(52,56,84,.24)', 40, 200); cloud(g, r, 50, 'rgba(236,238,255,.18)', 40, 160);
        for (let i = 0; i < 96; i++) {
          const x = r() * W, y = r() * H, s = 7 + r() * r() * 62;
          disc(g, '#5b5f78', x, y, s); disc(g, '#747991', x + s * .1, y - s * .12, s * .82); hoop(g, '#d7daea', 2 + s * .06, x, y, s, .3, 2.7); hoop(g, '#3e415a', 2 + s * .05, x, y, s, 3.5, 5.8);
        }
        for (const s of [-1, 1]) for (let y = 1000, i = 0; y < H; y += 40, i++) { const x = W / 2 + 88 + (i % 2 ? 13 : -13); if (s > 0) { g.fillStyle = '#494d66'; g.beginPath(); g.ellipse(x, y, 7, 14, 0, 0, TAU); g.fill(); for (let k = -10; k < 11; k += 5) fill(g, '#a4a8bb', x - 6, y + k, 12, 1.5); } }
        edges(g, '#44ffda', 24, 7); edges(g, '#d845bd', 36, 3);
        grain(g, r, 14000, ['#ffffff20', '#23264028'], 1, 3);
      },
      edge(e) { slab(e, 0x2a3059, .2, .26, -.03); pipe(e, e.i % 6 < 3 ? 0x44ffda : 0xe06bd0, .06, .3, true); } },
  };

  // Chevrons point at the lip and the title sits mid-slope on every ramp, so the cues read the same everywhere.
  function cues(g, d, title) {
    if (d.plate) { g.fillStyle = d.plate; g.beginPath(); g.roundRect(46, 782, W - 92, 92, 14); g.fill(); }
    for (let i = 40; i < H; i += 216) {
      if (d.plate && i > 700 && i < 900) continue;
      g.beginPath();
      for (const [x, y] of [[142, 62], [256, 0], [370, 62], [370, 89], [256, 27], [142, 89]]) g.lineTo(x, y + i);
      g.closePath(); g.strokeStyle = '#1512188c'; g.lineWidth = 9; g.lineJoin = 'round'; g.stroke(); g.fillStyle = d.mark; g.fill();
    }
    g.textAlign = 'center'; g.font = '60px Bungee'; g.lineJoin = 'round';
    if (!d.plate) { g.strokeStyle = '#1512189c'; g.lineWidth = 12; g.strokeText(title, 256, 848, 384); }
    g.fillStyle = d.title || d.ink; g.fillText(title, 256, 848, 384);
  }
  function deck(id, title) {
    const d = designs[id];
    const map = makeTex(W, H, g => { d.paint(g, seededRandom('ff-ramp:' + id)); cues(g, d, title); });
    return std(0xffffff, d.rough, d.metal || 0.02, d.bump ? { map, bumpMap: map, bumpScale: d.bump * 60 } : { map });
  }
  return { ids: Object.keys(designs), deck, edge: (id, e) => designs[id].edge(e), side: (id, i) => designs[id].side[i & 1] };
})();
