// ================= OUTFITS =================
// Puts the Wardrobe on the rider: hats on the head, back props on the chest, and the x-ray film tint. Every item is a
// group on the rig (RV.head.g / RV.chest.g), so it follows the ragdoll, replays and Big Head for free. Two showpieces
// (the Golden Crown and the Rocket Pack) are Meshy models; their code-built stand-ins show until they load, and stay
// if the build left the model out. Nothing here collides, scores or protects.
import { GLTFLoader as OutfitLoader } from 'three/addons/loaders/GLTFLoader.js';

const Outfits = (() => {
  // Where each rider's head ends and back begins, in the rig's own head and chest spaces. The Meshy figures were
  // measured from their skinned meshes; the classic rider's hair (its backwards cap gives way to a hat) is built
  // in 30-rider.js. s scales a perched hat (cone, crown) to the head's width. brow is the head-space height of the
  // brow, skull the ellipsoid the brow-fitted hats wrap (centre cy/cz, half-axes ax across, ay up, az front to
  // back), hair how far a rider's hair stands off that skull on top, chin where a chin strap passes under the jaw
  // [y, z]; all read off close-ups of each rider.
  const FIT = {
    // The race shell can fit over the actual Safety gear instead of stacking two helmets.
    protected: { brow: 0.074, skull: { cy: 0.025, cz: 0, ax: 0.191, ay: 0.18, az: 0.199 } },
    classic: { headTop: 0.176, back: -0.112, s: 1, brow: 0.085, hair: 0, skull: { cy: 0.01, cz: -0.008, ax: 0.158, ay: 0.166, az: 0.165 }, chin: [-0.165, 0.045] },
    meshy: { headTop: 0.171, back: -0.128, s: 1.02, brow: 0.024, hair: 0.027, skull: { cy: -0.01, cz: -0.043, ax: 0.158, ay: 0.161, az: 0.165 }, chin: [-0.199, 0.061] },
    zero: { headTop: 0.176, back: -0.19, s: 1.2, brow: 0.071, hair: 0.012, skull: { cy: 0.026, cz: -0.021, ax: 0.197, ay: 0.186, az: 0.227 }, chin: [-0.168, 0.116] },
    gram: { headTop: 0.223, back: -0.21, s: 1.43, brow: 0.085, hair: 0.02, skull: { cy: 0.015, cz: -0.075, ax: 0.239, ay: 0.208, az: 0.234 }, chin: [-0.181, 0.1] },
    punk: { headTop: 0.176, back: -0.135, s: 1.13, brow: 0.04, hair: 0.018, skull: { cy: 0, cz: -0.034, ax: 0.169, ay: 0.176, az: 0.165 }, chin: [-0.17, 0.085] },
    disco: { headTop: 0.223, back: -0.162, s: 1.32, brow: 0.073, hair: 0.023, skull: { cy: 0.04, cz: -0.087, ax: 0.234, ay: 0.205, az: 0.245 }, chin: [-0.175, 0.08] },
    crew: { headTop: 0.306, back: -0.15, s: 1.4, brow: 0.147, hair: 0.017, skull: { cy: 0.091, cz: -0.064, ax: 0.211, ay: 0.223, az: 0.224 }, chin: [-0.17, 0.115] },
    pops: { headTop: 0.217, back: -0.165, s: 1.24, brow: 0.09, hair: 0.012, skull: { cy: 0.031, cz: 0, ax: 0.193, ay: 0.196, az: 0.22 }, chin: [-0.177, 0.118] },
    patient: { headTop: 0.125, back: -0.15, s: 0.9, brow: 0.03, hair: 0.005, skull: { cy: -0.01, cz: -0.028, ax: 0.108, ay: 0.136, az: 0.12 }, chin: [-0.14, 0.05] },
  };
  // the skull's cross-section at height y: half-widths rx (across) and rz (front to back) about z = cz
  function skullAt(fit, y, clear = 0) {
    const k = fit.skull, t = (y - k.cy) / (k.ay + clear), f = Math.sqrt(Math.max(0, 1 - t * t));
    return { rx: (k.ax + clear) * f, rz: (k.az + clear) * f, cz: k.cz };
  }
  for (const fit of Object.values(FIT)) fit.r = skullAt(fit, fit.brow).rx;   // head half-width at the brow
  const HELMET_TOP = 0.204;            // the Safety helmet shell's crown in head space (60-game.js addSafetyGear)
  const FILMS = {
    navy: { rim: [0.25, 0.6, 1.0], tint: [0.26, 0.5, 1.0], glow: [0.8, 0.92, 1.0], floor: [0.006, 0.016, 0.05] },
    phosphor: { rim: [0.35, 1.0, 0.45], tint: [0.3, 0.9, 0.4] },
    amber: { rim: [1.0, 0.62, 0.22], tint: [1.0, 0.6, 0.25] },
    noir: { rim: [0.92, 0.92, 0.92], tint: [0.55, 0.55, 0.55] },
  };
  // a bright bone keeps most of its cool white and borrows half the film's hue (navy keeps today's exact glow)
  // and the darkest parts of the film keep navy's depth in the new hue
  for (const film of Object.values(FILMS)) if (!film.glow) {
    const peak = Math.max(...film.tint);
    film.glow = [0.8, 0.92, 1.0].map((v, i) => v * 0.5 + film.tint[i] / peak * 0.5);
    film.floor = film.tint.map(v => 0.05 * (v / peak) ** 1.6);
  }

  // the gown's print: pale blue cotton with a small navy diamond, drawn once on a 64 px canvas
  function gownPrint() {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    x.fillStyle = '#a9d3e6'; x.fillRect(0, 0, 64, 64);
    x.fillStyle = '#4f7fa6';
    for (const [cx, cy] of [[16, 16], [48, 48]]) { x.beginPath(); x.moveTo(cx, cy - 5); x.lineTo(cx + 4, cy); x.lineTo(cx, cy + 5); x.lineTo(cx - 4, cy); x.fill(); }
    x.fillStyle = '#eef7fb';
    for (const [cx, cy] of [[48, 16], [16, 48]]) { x.beginPath(); x.arc(cx, cy, 2.2, 0, Math.PI * 2); x.fill(); }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 8); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }

  // corrugated cardboard: tan with faint flutes and one marker line of feathers along the top
  function corrugated() {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    x.fillStyle = '#c49a62'; x.fillRect(0, 0, 64, 64);
    x.fillStyle = 'rgba(120,80,40,0.18)';
    for (let i = 0; i < 64; i += 8) x.fillRect(i, 0, 3, 64);
    x.strokeStyle = 'rgba(70,45,25,0.55)'; x.lineWidth = 2;
    x.beginPath(); for (let i = 0; i <= 64; i += 16) x.arc(i + 8, 40, 8, Math.PI, 0); x.stroke();
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 9); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }

  // ---------- textures: small canvases, drawn once ----------
  const canvasTex = (w, h, draw, repeat = [1, 1], srgb = true) => {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // non-woven polypropylene: pale blue, fine fibres lighter and darker
  const speckle = () => canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#9fcbe8'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const px = rnd() * w, py = rnd() * h, a = rnd() * Math.PI, l = 2 + rnd() * 5;
      x.strokeStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.32)' : 'rgba(40,90,140,0.2)'; x.lineWidth = 0.7;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
    }
  }, [3, 2]);
  // traffic-cone plastic: orange, scuffed and grubby towards the base (v = 0 at the base)
  const scuffed = () => canvasTex(128, 128, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ff7a26'); g.addColorStop(0.7, '#f2621a'); g.addColorStop(1, '#b8501e');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      const px = rnd() * w, py = h * (0.35 + rnd() * 0.65), l = 4 + rnd() * 14;
      x.strokeStyle = rnd() < 0.6 ? 'rgba(60,40,30,0.28)' : 'rgba(255,220,190,0.35)'; x.lineWidth = 0.6 + rnd();
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + l, py + (rnd() - 0.5) * 3); x.stroke();
    }
  });
  // retroreflective sleeve: white with a fine prism grid
  const prism = () => canvasTex(64, 64, (x, w, h) => {
    x.fillStyle = '#f4f6f2'; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(150,160,170,0.35)'; x.lineWidth = 1;
    for (let i = 0; i < w; i += 6) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + h, h); x.moveTo(i + h, 0); x.lineTo(i, h); x.stroke(); }
  }, [8, 1]);
  // crash test dummy: yellow and black quarters, a target mark on each side (u = 0 is the left, 0.5 the right)
  const quarters = () => canvasTex(256, 128, (x, w, h) => {
    for (let q = 0; q < 4; q++) { x.fillStyle = q % 2 ? '#17191c' : '#f5c518'; x.fillRect(q * w / 4, 0, w / 4, h); }
    for (const cx of [0, w / 2, w]) {
      const cy = h * 0.5, rx = 13, ry = 22;
      for (let q = 0; q < 4; q++) {
        x.fillStyle = q % 2 ? '#f5c518' : '#17191c';
        x.beginPath(); x.moveTo(cx, cy); x.ellipse(cx, cy, rx, ry, 0, q * Math.PI / 2, (q + 1) * Math.PI / 2); x.closePath(); x.fill();
      }
      x.strokeStyle = '#17191c'; x.lineWidth = 2; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); x.stroke();
    }
  });
  // terry sweatband: off-white loops with two red stripes
  const terry = () => canvasTex(64, 64, (x, w, h) => {
    x.fillStyle = '#efe9dc'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#c8202b'; x.fillRect(0, h * 0.18, w, h * 0.14); x.fillRect(0, h * 0.68, w, h * 0.14);
    for (let i = 0; i < 700; i++) { x.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(80,60,40,0.16)'; x.fillRect(rnd() * w, rnd() * h, 1.2, 1.2); }
  }, [14, 1]);
  // gauze: an open weave with a few loose threads
  const gauze = () => canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#f2eee6'; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(150,140,120,0.22)';
    for (let i = 0; i < w; i += 4) { x.fillRect(i, 0, 1, h); x.fillRect(0, i, w, 1); }
    x.strokeStyle = 'rgba(120,110,95,0.35)'; x.lineWidth = 0.8;
    for (let i = 0; i < 14; i++) { const px = rnd() * w, py = rnd() * h; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + 6, py + (rnd() - 0.5) * 8, px + 10 + rnd() * 10, py + (rnd() - 0.5) * 6); x.stroke(); }
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(110,100,85,0.28)'); g.addColorStop(0.12, 'rgba(0,0,0,0)'); g.addColorStop(0.88, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(110,100,85,0.28)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
  // a small seep through the gauze: dark at the heart, soaking out ragged
  const seep = () => canvasTex(64, 64, (x, w, h) => {
    for (let i = 0; i < 40; i++) {
      const px = w / 2 + (rnd() - 0.5) * 26, py = h / 2 + (rnd() - 0.5) * 22, r = 6 + rnd() * 10;
      const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(140,16,24,0.7)'); g.addColorStop(0.6, 'rgba(160,30,34,0.35)'); g.addColorStop(1, 'rgba(170,60,50,0)');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    }
  });
  // brushed steel: fine streaks along the ring
  const brushed = () => canvasTex(128, 16, (x, w, h) => {
    x.fillStyle = '#c3cad0'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { x.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.3)' : 'rgba(60,70,80,0.25)'; x.fillRect(rnd() * w, rnd() * h, 10 + rnd() * 40, 0.6); }
  }, [6, 1]);
  // the visor's mirror coat: an oil-slick sweep from blue through violet to gold, side to side across the brim
  const oilSlick = () => canvasTex(128, 8, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, w, 0);
    [['#2f6bff', 0], ['#8a3dff', 0.3], ['#ff4fa3', 0.5], ['#ff9a2f', 0.7], ['#ffd84a', 1]].forEach(([col, at]) => g.addColorStop(at, col));
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });

  // ---------- materials ----------
  function checks(ctx, x0, y0, cols, rows, size) {
    for (let row = 0; row < rows; row++) for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (row + c) % 2 ? '#10203d' : '#fff7dc';
      ctx.fillRect(x0 + size*c, y0 + size*row, size, size);
    }
  }
  const mat = {
    racing: phys(0xffffff, { clearcoat: 1, roughness: 0.29, map: canvasTex(128, 8, ctx => {
      ctx.fillStyle = '#ff491b'; ctx.fillRect(0, 0, 128, 8);
      ctx.fillStyle = '#10203d'; ctx.fillRect(43, 0, 42, 8);
      ctx.fillStyle = '#fff7dc'; ctx.fillRect(47, 0, 14, 8); ctx.fillRect(67, 0, 14, 8);
    }) }),
    silk: std(0xffffff, 0.66, 0, { side: THREE.DoubleSide, map: canvasTex(144, 768, ctx => {
      ctx.fillStyle = '#ff5117'; ctx.fillRect(0, 0, 144, 768);
      checks(ctx, 8, 0, 4, 24, 32);
      ctx.fillStyle = '#ffbf37'; for (const y of [704, 720]) ctx.fillRect(0, y, 144, 9);
    }) }),
    paper: phys(0xffffff, { map: speckle(), roughness: 0.88, sheen: 0.7, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xe4f3ff) }),
    paperBand: phys(0xb8d6ea, { map: speckle(), roughness: 0.8, sheen: 0.5, sheenColor: new THREE.Color(0xe4f3ff) }),
    cone: std(0xffffff, 0.5, 0, { map: scuffed() }), reflect: std(0xffffff, 0.3, 0, { map: prism(), emissive: 0x303030 }), rubber: std(0x1d1f22, 0.85),
    dummy: phys(0xffffff, { map: quarters(), roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.08 }), dummyK: std(0x16181b, 0.6), buckle: std(0xb8c0c8, 0.25, 1),
    band: std(0xffffff, 0.95, 0, { map: terry() }), brimUnder: std(0x23332b, 0.55),
    mirror: std(0xffffff, 0.12, 0.8, { map: oilSlick(), envMapIntensity: 1.7 }),
    gold: std(0xf2b63a, 0.28, 1), ruby: std(0xc0182e, 0.2, 0.1, { emissive: 0x3a0008 }), sapphire: std(0x2448c8, 0.2, 0.1, { emissive: 0x060c30 }),
    chrome: std(0xd6dde3, 0.18, 1), clear: std(0xeef8ff, 0.06, 0, { transparent: true, opacity: 0.42, envMapIntensity: 1.6, depthWrite: false }), fluid: std(0xf3dc6a, 0.25, 0, { transparent: true, opacity: 0.85 }),
    strap: std(0x6a4a30, 0.8),
    card: std(0xffffff, 0.95, 0, { map: corrugated() }), cardEdge: std(0xa57a45, 0.95), tape: std(0xd9d0b0, 0.5),
    rocket: std(0xd8262b, 0.35, 0.1), nozzle: std(0x9aa3ab, 0.25, 1),
    gauze: std(0xffffff, 0.95, 0, { map: gauze(), side: THREE.DoubleSide }), seep: std(0xffffff, 0.6, 0, { map: seep(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    gown: std(0xffffff, 0.9, 0, { side: THREE.DoubleSide, map: gownPrint() }), tie: std(0x5f8fa8, 0.8),
    halo: std(0xffffff, 0.3, 1, { map: brushed() }),
  };
  const add = (parent, geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(sx, sy, sz);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  // one mesh per material: each child's geometry is baked into the group's space and merged, so an item costs a
  // draw call per material however many parts it was built from
  function merge(group) {
    group.updateMatrixWorld(true);
    const inv = group.matrixWorld.clone().invert(), byMat = new Map(), old = [];
    group.traverse(node => {
      if (!node.isMesh) return;
      let g = node.geometry.clone().applyMatrix4(inv.clone().multiply(node.matrixWorld));
      if (g.index) g = g.toNonIndexed();
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      // a mesh with a material per group (an extrusion's faces and sides) splits into one geometry per group
      const parts = Array.isArray(node.material)
        ? g.groups.map(({ start, count, materialIndex }) => {
          const piece = new THREE.BufferGeometry();
          for (const [name, attr] of Object.entries(g.attributes)) piece.setAttribute(name, new THREE.BufferAttribute(attr.array.slice(start * attr.itemSize, (start + count) * attr.itemSize), attr.itemSize));
          return [node.material[materialIndex], piece];
        })
        : [[node.material, g]];
      for (const [material, piece] of parts) { if (!byMat.has(material)) byMat.set(material, []); byMat.get(material).push(piece); }
      old.push(node);
    });
    for (const node of old) { node.removeFromParent(); node.geometry.dispose(); }
    for (const child of [...group.children]) group.remove(child);
    for (const [material, list] of byMat) { const m = new THREE.Mesh(mergeGeometries(list), material); m.castShadow = true; group.add(m); }
  }

  // ---------- shapes that hug a rider's skull ----------
  // a strip round the skull between two edges, each [y, clearance]; slope tilts it (dy per metre of z). u runs
  // round it, scaled so a texture tiles squarely across a strip about `width` high
  function wrap(fit, edges, { from = -Math.PI, to = Math.PI, slope = 0, segs = 72, width = 0.034 } = {}) {
    const pos = [], uv = [], idx = [];
    const at = (a, y, out) => {
      let yy = y, e = skullAt(fit, y);
      for (let i = 0; i < 2; i++) { e = skullAt(fit, yy); yy = y + slope * (e.cz + Math.cos(a) * (e.rz + out)); }
      e = skullAt(fit, yy);
      return [Math.sin(a) * (e.rx + out), yy, e.cz + Math.cos(a) * (e.rz + out)];
    };
    let run = 0, prev = null;
    for (let i = 0; i <= segs; i++) {
      const a = from + (to - from) * i / segs, p = at(a, edges[0][0], edges[0][1]);
      if (prev) run += Math.hypot(p[0] - prev[0], p[2] - prev[2]);
      prev = p;
      edges.forEach(([y, out], j) => { pos.push(...(j ? at(a, y, out) : p)); uv.push(run / width, j); });
    }
    for (let i = 0; i < segs; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  // a closed loop round the skull at height y (a number, or a function of the angle round the head), on the skull
  // grown by `clear`
  function loop(fit, y, clear, segs = 72) {
    const pts = [];
    for (let i = 0; i < segs; i++) {
      const a = i / segs * Math.PI * 2, yy = typeof y === 'function' ? y(a) : y, e = skullAt(fit, yy, clear);
      pts.push(V3(Math.sin(a) * e.rx, yy, e.cz + Math.cos(a) * e.rz));
    }
    return new THREE.CatmullRomCurve3(pts, true);
  }
  // a dome over the skull, `clear` off it, down to base(a) at each angle round the head; bulge(t, a) adds to the
  // horizontal radius (t = 0 at the crown, 1 at the base). Keeps the sphere's uv: u round from the left, v up
  function shell(fit, clear, base, bulge = () => 0, wSeg = 56, hSeg = 18) {
    const g = new THREE.SphereGeometry(1, wSeg, hSeg, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position, k = fit.skull;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), t = Math.acos(Math.min(1, y)) / (Math.PI / 2);
      const tb = Math.acos(Math.max(-1, Math.min(1, (base(a) - k.cy) / (k.ay + clear)))), th = t * tb;
      const h = Math.sin(th) + bulge(t, a);
      p.setXYZ(i, Math.sin(a) * h * (k.ax + clear), k.cy + Math.cos(th) * (k.ay + clear), k.cz + Math.cos(a) * h * (k.az + clear));
    }
    g.computeVertexNormals();
    return g;
  }
  // a strap over the top of the skull in the plane through its centre with normal n, `clear` off it, down to y = low
  function strap(fit, n, width, clear, low, segs = 40) {
    const k = fit.skull, c = V3(0, k.cy, k.cz), up = V3(0, 1, 0).addScaledVector(n, -n.y).normalize(), side = n.clone().cross(up);
    const onto = d => { d = d.clone().normalize(); const s = 1 / Math.hypot(d.x / (k.ax + clear), d.y / (k.ay + clear), d.z / (k.az + clear)); return c.clone().addScaledVector(d, s); };
    const pos = [], uv = [], idx = [];
    let rows = 0, run = 0, prev = null;
    for (let i = 0; i <= segs; i++) {
      const f = -Math.PI * 0.62 + Math.PI * 1.24 * i / segs, d = up.clone().multiplyScalar(Math.cos(f)).addScaledVector(side, Math.sin(f)), mid = onto(d);
      if (mid.y < low) continue;
      if (prev) run += mid.distanceTo(prev);
      prev = mid;
      for (const s of [-1, 1]) { const q = onto(mid.clone().addScaledVector(n, s * width / 2).sub(c)); pos.push(q.x, q.y, q.z); uv.push(run / width, s > 0 ? 1 : 0); }
      rows++;
    }
    for (let i = 0; i < rows - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  // a tube with its surface rippled `amp` round `waves` times along it: the elastic edge of a paper cap
  function pleated(curve, segs, radius, amp, waves) {
    const g = new THREE.TubeGeometry(curve, segs, radius, 6, true), p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const w = Math.sin(Math.floor(i / 7) / segs * Math.PI * 2 * waves) * amp;
      p.setXYZ(i, p.getX(i) + n.getX(i) * w, p.getY(i) + n.getY(i) * w, p.getZ(i) + n.getZ(i) * w);
    }
    g.computeVertexNormals();
    return g;
  }

  // ---------- hats ----------
  // Perched hats (the cone and crown) are built with the brim at y = 0, the face towards +z; sink is how far below
  // the head's top the brim sits, and they scale by the rider's s. Fitted hats (brow: true) are built in head space
  // for one rider's skull and rebuilt when the rider changes.
  const HATS = {
    victory(g, fit) {
      const edge = a => fit.brow + 0.008 - 0.102 * Math.min(1, 1 - Math.cos(a));
      const clear = 0.019, dome = shell(fit, clear, edge);
      // Project the stripes straight across the crown to keep their width constant.
      const pos = dome.attributes.position;
      for (let i = 0; i < pos.count; i++) dome.attributes.uv.setXY(i, .5 + .48 * pos.getX(i) / (fit.skull.ax + clear), .5);
      add(g, dome, mat.racing);
      add(g, new THREE.TubeGeometry(loop(fit, edge, clear), 80, .007, 6, true), mat.dummyK);
      for (const s of [-1, 1]) {
        const y = fit.skull.cy + .016, x = skullAt(fit, y, clear).rx;
        add(g, new THREE.CylinderGeometry(.039, .039, .015, 20), mat.dummyK, s*x, y, fit.skull.cz, 0, 0, Math.PI/2);
        add(g, new THREE.CylinderGeometry(.029, .029, .01, 20), mat.gold, s*(x+.01), y, fit.skull.cz, 0, 0, Math.PI/2);
      }
      return { brow: true };
    },
    cap(g, fit) {   // a crinkled paper bouffant scrub cap on a pleated elastic edge
      const base = a => fit.brow + 0.016 - 0.012 * (1 - Math.cos(a));
      const crinkle = (t, a) => Math.sin(Math.PI * t ** 1.5) * (0.13 + 0.035 * Math.sin(a * 11 + Math.sin(t * 9) * 1.4) + 0.02 * Math.sin(a * 23 + t * 14)) + 0.012 * Math.sin(t * 31 + a * 5) * t;
      add(g, shell(fit, 0.02, base, crinkle, 64, 20), mat.paper);
      add(g, pleated(loop(fit, a => base(a) - 0.003, 0.024, 96), 192, 0.008, 0.0035, 56), mat.paperBand);
      return { brow: true };
    },
    cone(g) {  // a road cone wedged on at a tilt: chamfered square base, scuffed plastic, two reflective sleeves
      const c = new THREE.Group(); c.rotation.z = 0.11; c.rotation.x = -0.06; g.add(c);
      const sq = new THREE.Shape(), h = 0.125, k = 0.035;
      sq.moveTo(-h + k, -h); sq.lineTo(h - k, -h); sq.lineTo(h, -h + k); sq.lineTo(h, h - k); sq.lineTo(h - k, h); sq.lineTo(-h + k, h); sq.lineTo(-h, h - k); sq.lineTo(-h, -h + k); sq.closePath();
      sq.holes.push(new THREE.Path().absarc(0, 0, 0.1, 0, Math.PI * 2, true));
      add(c, new THREE.ExtrudeGeometry(sq, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1, curveSegments: 20 }), mat.rubber, 0, 0.004, 0, -Math.PI / 2, 0, Math.PI / 4);
      add(c, new THREE.CylinderGeometry(0.019, 0.104, 0.34, 32, 1, true), mat.cone, 0, 0.196, 0);
      add(c, new THREE.TorusGeometry(0.019, 0.004, 6, 20), mat.cone, 0, 0.366, 0, Math.PI / 2);
      add(c, new THREE.CylinderGeometry(0.0612, 0.0792, 0.058, 32, 1, true), mat.reflect, 0, 0.215, 0);
      add(c, new THREE.CylinderGeometry(0.0392, 0.0512, 0.04, 32, 1, true), mat.reflect, 0, 0.29, 0);
      return { sink: 0.012 };
    },
    dome(g, fit) {  // the crash test dummy's dome: clearcoat quarters, a target on each side, a rim and a chin strap
      const base = a => fit.brow + 0.012 - 0.05 * (1 - Math.cos(a)) / 2;
      add(g, shell(fit, 0.024, base, () => 0, 48, 16), mat.dummy);
      add(g, new THREE.TubeGeometry(loop(fit, base, 0.026), 96, 0.0075, 6, true), mat.dummyK);
      const [cy, cz] = fit.chin, ear = base(Math.PI / 2), mid = (ear + cy) / 2;
      const side = sx => { const e = skullAt(fit, mid); return V3(sx * (e.rx + 0.008), mid, e.cz + e.rz * 0.25); };
      const e0 = skullAt(fit, ear, 0.024);
      const chinStrap = new THREE.CatmullRomCurve3([V3(-e0.rx + 0.004, ear, fit.skull.cz + 0.01), side(-1), V3(-0.04, cy - 0.004, cz - 0.01), V3(0.04, cy - 0.004, cz - 0.01), side(1), V3(e0.rx - 0.004, ear, fit.skull.cz + 0.01)]);
      add(g, new THREE.TubeGeometry(chinStrap, 40, 0.0042, 5, false), mat.dummyK);
      add(g, new RoundedBoxGeometry(0.026, 0.008, 0.018, 1, 0.003), mat.buckle, 0, cy - 0.009, cz - 0.01);
      return { brow: true };
    },
    visor(g, fit) {  // a terry sweatband under a stiff, curved, mirrored stunt visor
      const y0 = fit.brow + 0.002, y1 = fit.brow + 0.04, t = 0.011;
      for (const edges of [[[y0, t], [y1, t]], [[y1, t], [y1, 0.001]], [[y0, 0.001], [y0, t]]]) add(g, wrap(fit, edges, { width: 0.04 }), mat.band);
      // the brim: from the band's front out and a little down, curving round the head and tapering to the temples
      const top = [], under = [], uvs = [], idx = [], A = 1.2, S = 36, R = 5;
      for (let i = 0; i <= S; i++) {
        const a = -A + 2 * A * i / S, e = skullAt(fit, y0), reach = 0.118 * Math.cos(a / A * Math.PI / 2) ** 0.75 + 0.004;
        for (let j = 0; j <= R; j++) {
          const d = reach * j / R, r = t + d, y = y0 + 0.004 - 0.2 * d - 0.6 * d * d;
          const p = [Math.sin(a) * (e.rx + r), y, e.cz + Math.cos(a) * (e.rz + r)];
          top.push(...p); under.push(p[0], p[1] - 0.005, p[2]); uvs.push(i / S, j / R);
        }
      }
      for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      const sheet = (pts, flip) => {
        const s = new THREE.BufferGeometry();
        s.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); s.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        s.setIndex(flip ? idx.map((_, n) => idx[n - (n % 3) + [0, 2, 1][n % 3]]) : idx); s.computeVertexNormals();
        return s;
      };
      add(g, sheet(top, true), mat.mirror);
      add(g, sheet(under, false), mat.brimUnder);
      const rimPts = [];
      for (let i = 0; i <= S; i++) { const n = (i * (R + 1) + R) * 3; rimPts.push(V3(top[n], top[n + 1] - 0.0025, top[n + 2])); }
      add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts), S * 2, 0.0028, 4, false), mat.brimUnder);
      return { brow: true };
    },
    crown(g) {  // stand-in for the Meshy crown: a gold band with five points and jewels
      add(g, new THREE.CylinderGeometry(0.118, 0.11, 0.06, 30, 1, true), mat.gold, 0, 0.03, 0);
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * Math.PI * 2, x = Math.sin(a) * 0.112, z = Math.cos(a) * 0.112;
        add(g, new THREE.ConeGeometry(0.03, 0.075, 4), mat.gold, x, 0.097, z, 0, a, 0);
        add(g, new THREE.SphereGeometry(0.013, 12, 8), i % 2 ? mat.sapphire : mat.ruby, x * 1.06, 0.03, z * 1.06);
      }
      return { sink: 0.035, width: 0.25 };
    },
    bandage(g, fit) {  // gauze wound round the brow, a pass over the crown, the end taped down and a small seep
      const b = fit.brow;
      add(g, wrap(fit, [[b + 0.002, 0.009], [b + 0.036, 0.009]]), mat.gauze);
      add(g, wrap(fit, [[b + 0.024, 0.012], [b + 0.058, 0.011]], { slope: -0.14 }), mat.gauze);
      add(g, wrap(fit, [[b + 0.012, 0.0145], [b + 0.046, 0.0135]], { slope: 0.12 }), mat.gauze);
      add(g, strap(fit, V3(1, 0.12, 0.5).normalize(), 0.04, 0.006 + fit.hair, b + 0.02), mat.gauze);
      add(g, wrap(fit, [[b + 0.016, 0.0165], [b + 0.042, 0.0165]], { from: 1.95, to: 2.3, slope: 0.12, segs: 8, width: 0.026 }), mat.tape);
      add(g, wrap(fit, [[b + 0.003, 0.0105], [b + 0.035, 0.0105]], { from: 0.02, to: 0.5, segs: 12, width: 0.075 }), mat.seep);
      return { brow: true };
    },
    halo(g, fit) {  // an orthopaedic halo: a brushed steel ring round the brow, pinned at the temples and behind
      const y = fit.brow + 0.014;
      add(g, new THREE.TubeGeometry(loop(fit, y, 0.042), 96, 0.0075, 8, true), mat.halo);
      for (const a of [0.62, -0.62, 2.3, -2.3]) {
        const e = skullAt(fit, y), dir = V3(Math.sin(a) * e.rx, 0, Math.cos(a) * e.rz);
        const o = skullAt(fit, y, 0.042), skin = V3(dir.x, y - 0.004, e.cz + dir.z), ring = V3(Math.sin(a) * o.rx, y, e.cz + Math.cos(a) * o.rz);
        const len = skin.distanceTo(ring) + 0.012, mid = skin.clone().add(ring).multiplyScalar(0.5);
        const pin = add(g, new THREE.CylinderGeometry(0.0032, 0.0032, len, 8), mat.chrome, mid.x, mid.y, mid.z);
        pin.quaternion.setFromUnitVectors(V3(0, 1, 0), ring.clone().sub(skin).normalize());
        const nut = add(g, new THREE.CylinderGeometry(0.0085, 0.0085, 0.012, 6), mat.chrome, ring.x, ring.y, ring.z);
        nut.quaternion.copy(pin.quaternion);
      }
      return { brow: true };
    },
  };

  // ---------- back props ----------
  // Seated, each is built against the back at z = 0, standing up the spine (chest space: +y up the spine, -z out of
  // the back). Lying on the gurney (pose 'supine') it is built in the ride's own frame about the chest (+y up, -z
  // towards the head, +x to the rider's left) and the group is turned to match, so nothing ends up under the rider.
  const BACKS = {
    scarf(g, fit, pose) {
      const lying = pose === 'supine';
      // Two separate ribbons share one cloth mesh and the existing wind animation.
      for (const s of [-1, 1]) {
        const strip = new THREE.PlaneGeometry(1, 1, 4, 22), pos = strip.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const u = pos.getX(i), v = .5 - pos.getY(i);
          const run = v * (s > 0 ? .61 : .47) - Math.abs(u) * v ** 9 * .055;
          const x = s * (.042 + run * .32) + u * .109;
          const wave = Math.sin(run * 15 + s) * (.006 + run * .035) + u * run * .068;
          if (lying) pos.setXYZ(i, x, .162 - Math.max(0, Math.abs(x) - .16) * .38 + wave, -.095 + run);
          else pos.setXYZ(i, x, .163 + run * (.14 * s - .049) + wave, -.027 - run);
        }
        strip.computeVertexNormals();
        add(g, strip, mat.silk);
      }
      if (lying) add(g, new RoundedBoxGeometry(.33, .053, .065, 2, .022), mat.ruby, 0, .16, -.092);
      else {
        add(g, new THREE.TorusGeometry(.119, .026, 8, 32), mat.ruby, 0, .172, .088, Math.PI/2, 0, 0, 1.15, 1, 1.22);
        add(g, new RoundedBoxGeometry(.112, .079, .07, 2, .026), mat.gold, 0, .17, -.042, 0, .19, .2);
      }
      return { cloth: true, clothMaterial: mat.silk };
    },
    iv(g, fit, pose) {  // a brushed IV pole with a clear bag, a drip chamber and a line to the arm
      const lying = pose === 'supine', x = lying ? 0.31 : 0.07, z = lying ? 0.04 : -0.05, y0 = lying ? -0.24 : -0.2, top = y0 + 0.98;
      add(g, new THREE.CylinderGeometry(0.0105, 0.0105, top - y0, 12), mat.halo, x, (y0 + top) / 2, z);
      add(g, new THREE.CylinderGeometry(0.005, 0.005, 0.21, 8), mat.halo, x, top - 0.012, z, 0, 0, Math.PI / 2);
      add(g, new THREE.SphereGeometry(0.014, 12, 8), mat.halo, x, top + 0.004, z);
      for (const sx of [-1, 1]) add(g, new THREE.TorusGeometry(0.011, 0.0028, 6, 12, Math.PI * 1.3), mat.halo, x + sx * 0.095, top - 0.024, z, 0, 0, Math.PI);
      const bx = x + 0.095, by = top - 0.14;
      add(g, new RoundedBoxGeometry(0.1, 0.15, 0.032, 2, 0.014), mat.clear, bx, by, z);
      add(g, new RoundedBoxGeometry(0.086, 0.082, 0.024, 2, 0.01), mat.fluid, bx, by - 0.026, z);
      add(g, new THREE.CylinderGeometry(0.0035, 0.0035, 0.03, 6), mat.clear, bx, by - 0.09, z);
      add(g, new THREE.CylinderGeometry(0.012, 0.011, 0.05, 12), mat.clear, bx, by - 0.13, z);
      add(g, new THREE.CylinderGeometry(0.0098, 0.009, 0.016, 12), mat.fluid, bx, by - 0.146, z);
      const end = lying ? V3(0.22, 0.02, 0.1) : V3(0.14, 0.12, 0.03);
      const line = new THREE.CatmullRomCurve3([V3(bx, by - 0.155, z), V3(bx + 0.04, by - 0.3, z - 0.01), V3((bx + end.x) / 2 + 0.05, (by + end.y) / 2 - 0.12, (z + end.z) / 2), end]);
      add(g, new THREE.TubeGeometry(line, 32, 0.0035, 6), mat.clear);
      add(g, new RoundedBoxGeometry(0.014, 0.03, 0.012, 1, 0.003), mat.fluid, bx + 0.035, by - 0.34, z - 0.01);
      if (lying) add(g, new RoundedBoxGeometry(0.05, 0.05, 0.04, 2, 0.008), mat.strap, x, y0 + 0.12, z);   // clamped to the rail
      else for (const y of [0.02, -0.12]) add(g, new RoundedBoxGeometry(0.3, 0.03, 0.03, 2, 0.01), mat.strap, 0, y, -0.01);
      return {};
    },
    wings(g, fit, pose) {  // cardboard wings half a metre long, swept up and out, marker feathers, taped on
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.bezierCurveTo(0.12, 0.08, 0.3, 0.26, 0.5, 0.46);
      shape.lineTo(0.42, 0.3); shape.lineTo(0.47, 0.24); shape.lineTo(0.38, 0.16); shape.lineTo(0.42, 0.08);
      shape.lineTo(0.31, 0.04); shape.lineTo(0.33, -0.04); shape.lineTo(0.2, -0.05);
      shape.bezierCurveTo(0.12, -0.07, 0.05, -0.06, 0, 0);
      const wing = new THREE.ExtrudeGeometry(shape, { depth: 0.008, bevelEnabled: false, curveSegments: 10 });
      const lying = pose === 'supine', hinges = [];
      for (const sx of [-1, 1]) {
        const side = new THREE.Group(); g.add(side);
        if (lying) {   // out to each side from under the shoulders, rising towards the head end
          const out = V3(sx, 0, 0), up = V3(sx * 0.15, 0.55, -0.82).normalize();
          side.position.set(sx * 0.17, -0.06, -0.02);
          side.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(out, up, out.clone().cross(up)));
        }
        else { side.position.set(sx * 0.05, 0.04, -0.03); side.rotation.set(0, sx > 0 ? 0.5 : Math.PI - 0.5, 0.12, 'YXZ'); }
        add(side, wing, [mat.card, mat.cardEdge], 0, 0, -0.004);
        side.updateMatrix(); hinges.push({ sx, m: side.matrix.clone() });
      }
      if (lying) for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.06, 0.004, 0.08), mat.tape, sx * 0.17, -0.055, -0.02);
      else {
        add(g, new RoundedBoxGeometry(0.12, 0.1, 0.02, 2, 0.006), mat.cardEdge, 0, 0.07, -0.022);
        for (const sx of [-1, 1]) {
          add(g, new THREE.BoxGeometry(0.09, 0.032, 0.004), mat.tape, sx * 0.05, 0.08, -0.034, 0, 0, sx * 0.5);
          add(g, new THREE.BoxGeometry(0.028, 0.004, 0.17), mat.tape, sx * 0.13, 0.2, 0.03, 0.15, 0, 0);   // over each shoulder
        }
      }
      return { hinges };
    },
    rocket(g) {  // stand-in for the Meshy rocket pack: twin red tanks with fins and chrome nozzles
      for (const sx of [-1, 1]) {
        add(g, new THREE.CylinderGeometry(0.048, 0.048, 0.26, 20), mat.rocket, sx * 0.065, 0.02, -0.06);
        add(g, new THREE.ConeGeometry(0.048, 0.08, 20), mat.rocket, sx * 0.065, 0.19, -0.06);
        add(g, new THREE.CylinderGeometry(0.03, 0.044, 0.05, 16, 1, true), mat.nozzle, sx * 0.065, -0.135, -0.06);
        add(g, new THREE.BoxGeometry(0.006, 0.09, 0.06), mat.rocket, sx * 0.122, -0.07, -0.06, 0, 0, sx * -0.3);
      }
      add(g, new RoundedBoxGeometry(0.09, 0.16, 0.04, 2, 0.01), mat.nozzle, 0, 0.02, -0.03);
      return { lift: 0.1 };
    },
    cape(g, fit, pose) {  // a hospital gown worn as a cape: printed cotton streaming back and up from a bound collar
      const lying = pose === 'supine', cloth = new THREE.PlaneGeometry(1, 1, 12, 16), pos = cloth.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i), v = 0.5 - pos.getY(i);   // u across -0.5..0.5, v 0 at the collar to 1 at the hem
        if (lying) {   // laid over the rider like a blanket, falling over the sides
          const x = u * 0.62, z = -0.13 + v * 0.72, over = Math.max(0, Math.abs(x) - 0.16);
          pos.setXYZ(i, x, 0.14 - 0.16 * Math.max(0, z - 0.12) - 1.6 * over * over - 0.4 * over + 0.008 * Math.sin(x * 40 + v * 6), z);
        } else {
          const x = u * (0.3 + 0.36 * v) * (1 - 0.08 * (2 * u) ** 4 * v), fold = (0.012 + 0.03 * v) * Math.sin(u * 13 + v * 4);
          pos.setXYZ(i, x, 0.21 - 0.26 * v + 0.24 * v * v + fold, -0.1 - 0.52 * v + 0.3 * fold);
        }
      }
      cloth.computeVertexNormals();
      add(g, cloth, mat.gown);
      if (lying) add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.6, 10), mat.tie, 0, 0.142, -0.13, 0, 0, Math.PI / 2);   // the folded hem
      else {
        add(g, new THREE.TorusGeometry(0.1, 0.014, 8, 28, Math.PI * 1.25), mat.tie, 0, 0.22, 0.02, Math.PI / 2, 0, Math.PI * 0.375 + Math.PI, 1, 1.15, 1);
        for (const sx of [-1, 1]) add(g, new THREE.CylinderGeometry(0.005, 0.004, 0.11, 6), mat.tie, sx * 0.035, 0.17, 0.1, 0.25, 0, sx * 0.4);
      }
      return { cloth: true };
    },
  };
  // where each upright ride puts the back props, in chest space, so they clear its handle or backrest; the gurney
  // lays the rider down, and the props are rebuilt for that
  const RIDE_BACK = { cart: { y: 0.05, z: 0 }, wheelchair: { y: 0.03, z: 0 }, wagon: { y: 0, z: 0 }, chair: { y: 0.08, z: -0.05 }, gurney: { supine: true }, scooter: { y: .09, z: -.075 } };
  const SUPINE_TILT = 1.3;   // the gurney seat's chest pitch (36-vehicles.js gurneySeat): undone so props stand in the ride's frame

  // ---------- build ----------
  const box = new THREE.Box3();
  function bounds(group) {   // in the group's own space, whatever it is attached to
    const saved = group.parent; saved?.remove(group);
    const p = group.position.clone(), q = group.quaternion.clone(), s = group.scale.clone();
    group.position.set(0, 0, 0); group.quaternion.identity(); group.scale.setScalar(1); group.updateMatrixWorld(true);
    box.setFromObject(group, true);
    const out = { min: box.min.clone(), max: box.max.clone() };
    group.position.copy(p); group.quaternion.copy(q); group.scale.copy(s);
    saved?.add(group);
    return out;
  }
  const items = {};
  // the rider's sun-coloured edge on what they wear, a touch softer than on the shirt (glass, fluid and decals stay as they are)
  const rimItem = root => root.traverse(o => { if (o.isMesh) for (const m of [o.material].flat()) if (!m.transparent) Look.rim(m, { strength: 0.3 }); });
  function make(id, slot, builder) {
    const group = new THREE.Group(), inner = new THREE.Group();
    group.name = 'outfit-' + id; group.visible = false; group.add(inner);
    const spec = builder(inner, FIT.classic, 'seated') || {};
    merge(inner); rimItem(inner);
    items[id] = { id, slot, group, inner, spec, builder, fitted: slot === 'hat' ? 'classic' : 'seated', glb: false, minY: bounds(group).min.y };
    rig(items[id]);
    (slot === 'hat' ? RV.head.g : RV.chest.g).add(group);
  }
  // a fitted hat is rebuilt for the rider wearing it, and a back prop for sitting or lying, the first time it is
  // shown that way
  function refit(item, rider, pose) {
    const key = item.slot === 'hat' ? rider : pose;
    if (item.glb || item.fitted === key || (item.slot === 'hat' && !item.spec.brow) || (item.slot === 'back' && item.id === 'rocket')) return;
    const inner = new THREE.Group();
    item.spec = { ...item.spec, ...item.builder(inner, FIT[rider], pose) };
    merge(inner); rimItem(inner);
    item.group.remove(item.inner);
    item.inner.traverse(node => { if (node.isMesh) node.geometry.dispose(); });
    item.group.add(inner);
    item.inner = inner; item.fitted = key;
    item.minY = bounds(item.group).min.y;
    rig(item);
  }
  // ---------- moving parts ----------
  // the cape's cloth keeps its rest shape and how free each point is (0 at the collar, 1 at the hem); each wing keeps
  // the triangles that belong to it and its hinge, so it can swing about the hinge's own up axis
  function rig(item) {
    item.anim = null;
    if (item.spec.cloth) {
      const mesh = item.inner.children.find(m => m.material === (item.spec.clothMaterial || mat.gown)), attr = mesh.geometry.attributes.position;
      attr.setUsage(THREE.DynamicDrawUsage);
      const rest = attr.array.slice(), n = attr.count, free = new Float32Array(n);
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < n; i++) { lo = Math.min(lo, rest[i * 3 + 2]); hi = Math.max(hi, rest[i * 3 + 2]); }
      const lying = item.fitted === 'supine';
      for (let i = 0; i < n; i++) free[i] = Math.max(0, Math.min(1, lying ? (rest[i * 3 + 2] - lo) / (hi - lo) : (hi - rest[i * 3 + 2]) / (hi - lo)));
      item.anim = { cloth: { attr, rest, free, lying, moved: false } };
    }
    if (item.spec.hinges) {
      const sides = item.spec.hinges.map(({ sx, m }) => ({ sx, m, inv: m.clone().invert() })), parts = [], q = new THREE.Vector3();
      for (const mesh of item.inner.children) {
        if (mesh.material !== mat.card && mesh.material !== mat.cardEdge) continue;
        const attr = mesh.geometry.attributes.position, norm = mesh.geometry.attributes.normal;
        attr.setUsage(THREE.DynamicDrawUsage); norm.setUsage(THREE.DynamicDrawUsage);
        const rest = attr.array.slice(), restN = norm.array.slice();
        const onWing = (side, i) => { q.fromArray(rest, i * 3).applyMatrix4(side.inv); return Math.abs(q.z) < 0.0046 && q.x > -0.002 && q.x < 0.506 && q.y > -0.08 && q.y < 0.47; };
        const bySide = sides.map(side => {
          const idx = [];
          for (let t = 0; t < attr.count; t += 3) if (onWing(side, t) && onWing(side, t + 1) && onWing(side, t + 2)) idx.push(t, t + 1, t + 2);
          return { side, idx: Int32Array.from(idx) };
        });
        parts.push({ attr, norm, rest, restN, bySide });
      }
      item.anim = { wings: parts };
    }
  }
  for (const [id, build] of Object.entries(HATS)) make(id, 'hat', build);
  for (const [id, build] of Object.entries(BACKS)) make(id, 'back', build);

  // the Meshy showpieces replace their stand-ins once parsed, sized to the stand-in's footprint. Each loads the first
  // time it is worn or tried on (apply), so a player who never wears one never downloads or decodes it.
  let loading = 0;
  const showpieces = {};
  function loadShowpiece(id, modelId, place) {
    if (typeof hasModel !== 'function' || !hasModel(modelId)) return;
    showpieces[id] = () => fetchShowpiece(id, modelId, place);
  }
  function fetchShowpiece(id, modelId, place) {
    loading++;
    loadModel(new OutfitLoader(), modelId).then(gltf => {
      if (!gltf) return;
      const root = gltf.scene, item = items[id];
      root.traverse(node => { if (node.isMesh) { node.castShadow = true; node.receiveShadow = false; if (node.material?.map) node.material.map.anisotropy = 4; } });
      rimItem(root);
      const holder = new THREE.Group(); holder.add(root);
      root.updateMatrixWorld(true);
      box.setFromObject(root, true);
      const size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
      place(holder, root, size, centre);
      item.group.remove(item.inner);
      item.inner = holder; holder.userData.glb = true;
      item.group.add(holder);
      item.glb = true;
      item.minY = bounds(item.group).min.y;
      apply();
    }).catch(error => console.warn('outfit model', modelId, error)).finally(() => { loading--; });
  }
  // the crown: 0.25 m across, resting on its rim
  loadShowpiece('crown', 'meshy-crown-glb', (holder, root, size, centre) => {
    const k = 0.25 / Math.max(size.x, size.z);
    root.position.set(-centre.x, -(centre.y - size.y / 2), -centre.z);
    holder.scale.setScalar(k);
  });
  // the rocket pack: 0.36 m tall on the back, straps towards the rider. Meshy builds models facing +z, so the
  // pack's front (its straps) faces the viewer; turn it to face the rider's back.
  loadShowpiece('rocket', 'meshy-rocket-glb', (holder, root, size, centre) => {
    const k = 0.36 / size.y;
    root.position.set(-centre.x, -centre.y, -centre.z);
    holder.scale.setScalar(k);
    holder.rotation.y = Math.PI;
    holder.position.set(0, 0.09, -(size.z * k) / 2 + 0.04);
  });

  // ---------- sparks: one small instanced burst, only updated while alive ----------
  const SPARKS = 28;
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffb347, toneMapped: false });
  const sparkMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.014, 0), sparkMat, SPARKS);
  sparkMesh.frustumCulled = false; sparkMesh.count = 0; sparkMesh.castShadow = false;
  const spark = Array.from({ length: SPARKS }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0 }));
  let sparksAlive = 0, sparkParent = null;
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _v = new THREE.Vector3();

  // ---------- state ----------
  let xray = false, applied = '', currentRider = 'classic', film = 'navy';
  // a hat knocked off in a crash: a copy of it flies from the head, bounces once and lies where it lands until the
  // next attempt. offShown is what is drawn (a replay frame says whether the hat is off yet); off is the live state
  const flyer = new THREE.Group();
  flyer.name = 'outfit-flyer'; flyer.visible = false;
  if (typeof scene !== 'undefined') scene.add(flyer);
  let off = null, offShown = false, flyerId = null;
  const riderKey = () => (typeof MeshyRider !== 'undefined' && MeshyRider.active && MeshyRider.skin) || 'classic';
  const rideId = () => (typeof Vehicles !== 'undefined' && Vehicles.current?.id) || 'cart';
  const helmetShown = () => typeof safetyGear !== 'undefined' && safetyGear.helmet.some(m => m.visible);

  function setFilm(id) {
    const f = FILMS[id] ?? FILMS.navy;
    film = FILMS[id] ? id : 'navy';
    xrayMat.uniforms.uColor.value.setRGB(...f.rim);
    grade.uniforms.uXrayTint.value.setRGB(...f.tint);
    grade.uniforms.uXrayGlow.value.setRGB(...f.glow);
    grade.uniforms.uXrayFloor.value.setRGB(...f.floor);
    MeshyRider.setXrayColor?.(xrayMat.uniforms.uColor.value);
  }

  // The three cart number plates share a single map. Replace the print without
  // adding a coplanar decal or interfering with the player's chosen paint.
  const plate = cartGroup.children.find(m => m.geometry?.type === 'PlaneGeometry' && m.material?.map)?.material;
  const stockPlate = plate?.map;
  let podiumPlate;
  function apply() {
    const worn = Wardrobe.worn();
    if (plate) {
      if (worn.hat === 'victory') {
        podiumPlate ??= canvasTex(256, 112, ctx => {
          ctx.fillStyle = '#fd481d'; ctx.fillRect(0, 0, 256, 112);
          for (const x of [0, 200]) checks(ctx, x, 0, 4, 8, 14);
          ctx.translate(128, 56); ctx.transform(1, 0, -.18, 1, 0, 0);
          ctx.font = '900 94px sans-serif'; ctx.textAlign = 'center';
          ctx.fillStyle = '#10203d'; ctx.fillText('05', 2, 38);
          ctx.fillStyle = '#fff7dc'; ctx.fillText('05', -2, 33);
        });
        plate.map = podiumPlate;
      } else plate.map = stockPlate;
    }
    for (const id of Object.values(worn)) if (showpieces[id]) { const load = showpieces[id]; delete showpieces[id]; load(); }
    currentRider = riderKey();
    const fit = FIT[currentRider], helmet = helmetShown();
    for (const item of Object.values(items)) {
      const on = !xray && worn[item.slot] === item.id && !(item.slot === 'hat' && offShown && flyerId === item.id);
      item.group.visible = on;
      if (!on) continue;
      if (item.slot === 'hat') {
        const cover = item.id === 'victory' && helmet;
        refit(item, cover ? 'protected' : currentRider, 'seated');
        const s = item.spec.brow ? 1 : fit.s;
        let y = item.spec.brow ? 0 : fit.headTop - (item.spec.sink ?? 0.04) * s;
        if (helmet && !cover) y = Math.max(y, HELMET_TOP - 0.012 - item.minY * s);
        item.group.position.set(0, y, 0);
        item.group.scale.setScalar(s);
      } else {
        const ride = RIDE_BACK[rideId()] ?? {}, pose = ride.supine ? 'supine' : 'seated';
        refit(item, currentRider, pose);
        if (!ride.supine) { item.group.position.set(0, (ride.y ?? 0) + (item.spec.lift ?? 0), fit.back + (ride.z ?? 0)); item.group.rotation.set(0, 0, 0); }
        else if (item.id === 'rocket') { item.group.position.set(0, -0.08, 0.1); item.group.rotation.set(0, Math.PI, 0); }   // strapped to the chest
        else { item.group.position.set(0, 0, 0); item.group.rotation.set(SUPINE_TILT, 0, 0); }
        item.group.scale.setScalar(currentRider === 'classic' ? 1 : 0.95);
      }
    }
    // the classic rider's own backwards cap gives way to a hat (and stays away while the hat lies where it fell)
    if (RV.head.cap) RV.head.cap.visible = !worn.hat || xray;
    flyer.visible = offShown && !xray && worn.hat === flyerId;
    setFilm(worn.film);
    applied = currentRider + helmet + rideId();
    if (typeof sceneDirty !== 'undefined') sceneDirty = true;
  }
  // wearing a different hat puts things back; a try-on leaves the fallen hat lying where it is
  Wardrobe.onChange(() => { if (off && Wardrobe.saved().hat !== off.id) restore(); else apply(); });

  function setXray(on) { if (xray === on) return; xray = on; apply(); }

  // Arcade bail or a Safety throw: a short shower from the rocket pack's nozzles
  function bail() {
    const item = items.rocket;
    if (!item.group.visible) return;
    if (!sparkParent) { sparkParent = (typeof scene !== 'undefined' ? scene : null); sparkParent?.add(sparkMesh); }
    item.group.updateMatrixWorld(true);
    item.group.getWorldQuaternion(_q);
    for (let i = 0; i < SPARKS; i++) {
      const sx = i % 2 ? 1 : -1;
      _p.set(sx * 0.065, -0.16, -0.06).applyMatrix4(item.group.matrixWorld);
      _v.set((Math.random() - 0.5) * 0.9, -1.6 - Math.random() * 1.6, -0.6 - Math.random() * 0.8).applyQuaternion(_q);
      spark[i].p.copy(_p); spark[i].v.copy(_v); spark[i].life = 0.35 + Math.random() * 0.45;
    }
    sparksAlive = SPARKS;
    sparkMesh.count = SPARKS;
  }

  // the worn back item moves with the rider: the cape ripples with speed and any crosswind, the wings beat in the air
  const motion = { cape: 0, wings: 0 }, chestAt = new THREE.Vector3(), chestWas = new THREE.Vector3(), _r = new THREE.Matrix4(), _w = new THREE.Matrix4(), _n = new THREE.Matrix3();
  let tracking = false, speed = 0, capeAmp = 0, capePhase = 0, flapAmp = 0, flapPhase = 0;
  function animate(dt) {
    const item = items[Wardrobe.worn().back];
    if (!item?.anim || !item.group.visible || !(dt > 0)) { tracking = false; return; }
    // speed from how far the chest moved: the cart while seated, the body after a bail, and a replay too
    RV.chest.g.getWorldPosition(chestAt);
    let v = tracking ? chestAt.distanceTo(chestWas) / dt : 0;
    if (v > 40 || v < 0.5) v = 0;   // a retry's jump back to the start, or the idle sway on the title screen
    chestWas.copy(chestAt); tracking = true;
    speed += (v - speed) * (1 - Math.exp(-5 * dt));
    const { cloth, wings } = item.anim;
    if (cloth) {
      const wind = typeof Wind !== 'undefined' ? Math.abs(Wind.current() || 0) : 0;
      const want = Math.min(0.045, speed * 0.0045 + wind * 0.004) * (cloth.lying ? 0.4 : 1);
      capeAmp += (want - capeAmp) * (1 - Math.exp(-4 * dt));
      capePhase += dt * (6 + Math.min(speed, 12) * 0.8);
      if (capeAmp < 1e-4) { if (cloth.moved) { cloth.attr.array.set(cloth.rest); cloth.attr.needsUpdate = true; cloth.moved = false; } capeAmp = 0; motion.cape = 0; }
      else {
        const a = cloth.attr.array, r = cloth.rest, f = cloth.free;
        let most = 0;
        for (let i = 0, n = f.length; i < n; i++) {
          const k = f[i], wave = capeAmp * k ** 1.4 * Math.sin(r[i * 3] * 14 + k * 9 - capePhase);
          const dy = cloth.lying ? wave * 0.6 : wave + capeAmp * 0.6 * k * k, dz = cloth.lying ? 0 : wave * 0.35;
          a[i * 3 + 1] = r[i * 3 + 1] + dy; a[i * 3 + 2] = r[i * 3 + 2] + dz;
          most = Math.max(most, Math.hypot(dy, dz));
        }
        cloth.attr.needsUpdate = true; cloth.moved = true; motion.cape = most;
      }
    }
    if (wings) {
      const air = typeof Aerial !== 'undefined' && !!Aerial.read()?.airborne;
      flapAmp += ((air ? 1 : 0) - flapAmp) * (1 - Math.exp(-(air ? 6 : 8) * dt));
      flapPhase = flapAmp < 1e-3 ? 0 : flapPhase + dt * Math.PI * 2 * 1.7;
      const angle = flapAmp < 1e-3 ? 0 : flapAmp * 0.42 * Math.sin(flapPhase);
      if (angle === motion.wings) return;
      motion.wings = angle;
      for (const part of wings) {
        const a = part.attr.array, nn = part.norm.array;
        for (const { side, idx } of part.bySide) {
          _w.multiplyMatrices(side.m, _r.makeRotationY(side.sx * angle)).multiply(side.inv);
          _n.setFromMatrix4(_w);
          const e = _w.elements, m = _n.elements;
          for (let j = 0; j < idx.length; j++) {
            const o = idx[j] * 3, x = part.rest[o], y = part.rest[o + 1], z = part.rest[o + 2];
            a[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; a[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; a[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
            const u = part.restN[o], v = part.restN[o + 1], w = part.restN[o + 2];
            nn[o] = m[0] * u + m[3] * v + m[6] * w; nn[o + 1] = m[1] * u + m[4] * v + m[7] * w; nn[o + 2] = m[2] * u + m[5] * v + m[8] * w;
          }
        }
        part.attr.needsUpdate = true; part.norm.needsUpdate = true;
      }
    }
  }

  function knock(vel) {
    const id = Wardrobe.worn().hat, item = items[id];
    if (!item || !item.group.visible || off) return false;
    item.group.updateWorldMatrix(true, false);
    item.group.matrixWorld.decompose(flyer.position, flyer.quaternion, flyer.scale);
    flyer.clear();
    const body = item.group.clone();
    body.position.set(0, 0, 0); body.quaternion.identity(); body.scale.setScalar(1); body.visible = true;
    flyer.add(body);
    const spin = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(7 + Math.random() * 2);
    off = { id, v: vel.clone().add(new THREE.Vector3(0, 2.5, 0)), w: spin, lift: -item.minY * flyer.scale.y, bounced: false, resting: false, upright: null, t: 0 };
    flyerId = id; offShown = true;
    apply();
    return true;
  }
  function restore() {
    if (!off) return;
    off = null; offShown = false;
    apply();
  }
  const _up = new THREE.Vector3(0, 1, 0), _fw = new THREE.Vector3();
  function fly(dt) {
    const h = dt * (typeof G !== 'undefined' ? G.timeScale ?? 1 : 1);
    off.t += h;
    off.v.y -= 9.8 * h;
    flyer.position.addScaledVector(off.v, h);
    const turn = off.w.length();
    if (turn > 1e-4) { _q.setFromAxisAngle(_v.copy(off.w).divideScalar(turn), turn * h); flyer.quaternion.premultiply(_q); }
    const ground = groundAt(flyer.position.x, flyer.position.z), floor = (Number.isFinite(ground) ? ground : -50) + off.lift;
    if (!off.upright && (flyer.position.y <= floor || off.t > 6)) {
      // it lands the way up it was spinning closest to, turned however it faced
      _fw.set(0, 0, 1).applyQuaternion(flyer.quaternion);
      off.upright = new THREE.Quaternion().setFromAxisAngle(_up, Math.atan2(_fw.x, _fw.z));
    }
    if (off.upright) flyer.quaternion.slerp(off.upright, 1 - Math.exp(-12 * h));
    if (flyer.position.y <= floor || off.t > 6) {
      flyer.position.y = Math.max(flyer.position.y, floor);
      if (!off.bounced && off.v.y < -1) { off.bounced = true; off.v.set(off.v.x * 0.5, -off.v.y * 0.3, off.v.z * 0.5); off.w.multiplyScalar(0.4); }
      else { off.resting = true; flyer.position.y = floor; flyer.quaternion.copy(off.upright); }
    }
  }

  function update(dt) {
    if (riderKey() + helmetShown() + rideId() !== applied) apply();
    const replaying = typeof Replay !== 'undefined' && Replay.active;
    if (off && !replaying) {
      if (G.state === 'title' || G.state === 'aim') restore();   // the next attempt starts with the hat back on
      else if (!off.resting && dt > 0) fly(dt);
    }
    animate(dt);
    if (!sparksAlive) return;
    let alive = 0;
    for (let i = 0; i < SPARKS; i++) {
      const sp = spark[i];
      if (sp.life > 0) {
        sp.life -= dt; sp.v.y -= 9.8 * dt; sp.v.multiplyScalar(Math.exp(-1.5 * dt)); sp.p.addScaledVector(sp.v, dt);
      }
      const k = sp.life > 0 ? Math.min(1, sp.life * 4) : 0;
      if (k > 0) alive++;
      _s.setScalar(k); _m.compose(sp.p, _q.identity(), _s);
      sparkMesh.setMatrixAt(i, _m);
    }
    sparkMesh.instanceMatrix.needsUpdate = true;
    sparksAlive = alive;
    if (!alive) sparkMesh.count = 0;
  }

  // test and screenshot hooks
  function debug() {
    const worn = Wardrobe.worn(), fit = FIT[currentRider];
    const slot = s => {
      const item = items[worn[s]];
      if (!item) return null;
      item.group.updateWorldMatrix(true, true);
      box.setFromObject(item.group, true);
      const minWorldY = box.min.y;
      const ws = new THREE.Vector3(); item.group.getWorldScale(ws);
      let meshes = 0; item.inner.traverse(n => { if (n.isMesh) meshes++; });
      const world = { min: box.min.toArray(), max: box.max.toArray() };
      const own = bounds(item.group), at = item.group.position, k = item.group.scale.x;
      const head = v => [at.x + v.x * k, at.y + v.y * k, at.z + v.z * k];
      return { id: item.id, visible: item.group.visible, parent: item.group.parent === RV.head.g ? 'head' : item.group.parent === RV.chest.g ? 'chest' : '?',
        glb: item.glb, localY: item.group.position.y, bottom: item.group.position.y + item.minY * item.group.scale.y, minWorldY, worldScale: ws.x / item.group.scale.x, meshes, box: { min: head(own.min), max: head(own.max) }, world };
    };
    const helmet = safetyGear.helmet[0];
    helmet.updateWorldMatrix(true, false);
    const helmetBox = new THREE.Box3().setFromObject(helmet, true), helmetTop = bounds(helmet).max.y * helmet.scale.y + helmet.position.y;
    const hs = new THREE.Vector3(); RV.head.g.getWorldScale(hs);
    return { rider: currentRider, hat: slot('hat'), back: slot('back'), film, headTop: fit.headTop,
      tint: grade.uniforms.uXrayTint.value.toArray(), rim: xrayMat.uniforms.uColor.value.toArray(),
      helmetVisible: helmet.visible, helmetMaxWorldY: helmetBox.max.y, helmetTop, headWorldScale: hs.x, classicCap: RV.head.cap?.visible ?? null, sparks: sparksAlive, motion: { ...motion } };
  }
  // one rendered frame looking at the hat or the back, returned as a PNG data URL; the camera is put back after
  function closeUp(which) {
    const target = which === 'back' ? RV.chest.g : RV.head.g;
    target.updateWorldMatrix(true, false);
    const at = target.getWorldPosition(new THREE.Vector3()), q = target.getWorldQuaternion(new THREE.Quaternion());
    const saved = { p: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov };
    const dir = which === 'back' ? V3(0.75, 1.0, -1) : V3(0.6, 0.35, 1);
    camera.position.copy(at).add(dir.normalize().multiplyScalar(which === 'back' ? 1.45 : 0.85).applyQuaternion(q));
    camera.lookAt(at.x, at.y + (which === 'back' ? 0.12 : 0.1), at.z);
    camera.fov = 40; camera.updateProjectionMatrix();
    composer.render(0);
    const url = renderer.domElement.toDataURL('image/png');
    camera.position.copy(saved.p); camera.quaternion.copy(saved.q); camera.fov = saved.fov; camera.updateProjectionMatrix();
    return url;
  }

  // the Medical File's portrait: head and shoulders in the outfit worn, a 160 px JPEG, drawn again only when the
  // rider or the outfit changes. A hat lying where it fell is put back on for the picture.
  let portraitKey = null, portraitUrl = null, portraitCanvas = null;
  function portrait() {
    try {
      const worn = Wardrobe.worn(), key = [riderKey(), worn.hat, worn.back, worn.film].join('|');
      if (key === portraitKey || xray) return portraitUrl;
      const hatWasOff = offShown;
      if (hatWasOff) { offShown = false; apply(); }
      const head = RV.head.g;
      head.updateWorldMatrix(true, false);
      const at = head.getWorldPosition(new THREE.Vector3()), q = head.getWorldQuaternion(new THREE.Quaternion());
      const saved = { p: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov };
      camera.position.copy(at).add(V3(0.32, 0.12, 1).normalize().multiplyScalar(1.2).applyQuaternion(q));
      camera.lookAt(at.x, at.y - 0.04, at.z);
      // the centre square spans 40 degrees whichever way the screen is turned (a tall phone canvas needs a wider view)
      const src = renderer.domElement, side = Math.min(src.width, src.height);
      camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(20)) * src.height / side));
      camera.updateProjectionMatrix();
      composer.render(0);
      portraitCanvas ??= Object.assign(document.createElement('canvas'), { width: 160, height: 160 });
      const ctx = portraitCanvas.getContext('2d');
      ctx.drawImage(src, (src.width - side) / 2, (src.height - side) / 2, side, side, 0, 0, 160, 160);
      const url = portraitCanvas.toDataURL('image/jpeg', 0.86);
      camera.position.copy(saved.p); camera.quaternion.copy(saved.q); camera.fov = saved.fov; camera.updateProjectionMatrix();
      if (hatWasOff) { offShown = true; apply(); }
      composer.render(0);   // put the scene behind the file back as it was
      portraitKey = key; portraitUrl = url;
      return url;
    } catch { return null; }
  }

  return { apply, setXray, bail, update, debug, closeUp, portrait, knock, flyer,
    // whether the hat is off the head as drawn: the live state, or the replay frame being shown
    hatOff: () => offShown,
    // replay playback: whether this frame shows the hat off yet
    showHatOff(on) { on = !!on; if (on === offShown) return; offShown = on; apply(); }, rider: () => currentRider, FILMS, FIT, ready: () => new Promise(resolve => { const wait = () => loading ? setTimeout(wait, 50) : resolve(); wait(); }) };
})();
