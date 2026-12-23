// ---------- backdrop: terrain to the horizon, tree cover, distant skylines and birds ----------
// Each course gets a ring of terrain that starts at the edge of its own ground and rolls out to hills and a
// mountain range near the horizon, so the world no longer ends at a hard line against the sky. The ring is
// built once per course, after the course geometry, and lives in courseGroup so it hides with the course.
const Backdrop = (() => {
  const seaTime = { value: 0 };
  let seaStart = 0;
  function sea(t) { seaTime.value = settings.motion ? 0 : t; }
  const PALETTES = {
    alpine: { low: 0xe2f4ff, hill: 0xbcd7ea, hill2: 0xd4e7f0, forest: 0x204551, rock: 0x627994, snow: 0xf9feff, snowLine: 46, trees: true },
    green: { low: 0x557a35, hill: 0x4a6e2e, hill2: 0x6f8c3e, forest: 0x2e4a24, rock: 0x5f646c, snow: 0xe9eef4, snowLine: 108, trees: true },
    urban: { low: 0x6b7445, hill: 0x5b6a3a, hill2: 0x7f8250, forest: 0x34492a, rock: 0x6a6764, snow: 0xe6ebf1, snowLine: 120, trees: true },
    desert: { low: 0xb89366, hill: 0xae7e50, hill2: 0xc49c6a, forest: 0x77703f, rock: 0x94593e, snow: 0, snowLine: 1e9, trees: false, mesa: true },
  };
  const CONFIG = {
    lodge: { palette: 'alpine', hills: 36, mtn: 205, mtnR: [215, 350] },
    scrapyard: { palette: 'desert', hills: 11, mtn: 118 },
    plaza: { palette: 'green', hills: 7, mtn: 95, mtnR: [340, 450] },
    'loading-dock': { palette: 'urban', hills: 16, mtn: 120, city: { a: Math.PI / 2, spread: 0.9, r: [190, 260], n: 36, h: [14, 55] } },
    skatepark: { palette: 'green', hills: 22, mtn: 140, city: { a: Math.PI / 2 + 0.55, spread: 0.4, r: [220, 280], n: 18, h: [12, 45] } },
    garage: { palette: 'urban', hills: 12, mtn: 110, city: { a: Math.PI / 2, spread: 1.15, r: [170, 250], n: 60, h: [20, 95] } },
    carwash: { palette: 'desert', hills: 18, mtn: 150 },
    airport: { palette: 'urban', hills: 6, mtn: 86, city: { a: Math.PI / 2, spread: 1.4, r: [240, 285], n: 25, h: [10, 60] } },
    trampoline: { palette: 'urban', hills: 12, mtn: 110 },
    furniture: { palette: 'urban', hills: 12, mtn: 110 },
    barn: { palette: 'urban', hills: 12, mtn: 110 },
    bowling: { palette: 'urban', hills: 12, mtn: 110 }, // enclosed lanes, no skyline through the walls
    mall: { palette: 'urban', hills: 14, mtn: 120, city: { a: Math.PI / 2, spread: 0.9, r: [170, 240], n: 44, h: [18, 80] } },
    ramp: { palette: 'green', hills: 18, mtn: 120, city: { a: Math.PI / 2, spread: 0.8, r: [180, 250], n: 30, h: [10, 40] } },
  };
  const OUTER = 560;
  // What a rider lands on when they clear the course altogether.
  const OUTFIELD = {
    alpine: { name: 'Snow field', hard: 0.45, dust: true, outfield: true },
    green: { name: 'Open field', hard: 0.6, dust: true, grass: true, outfield: true },
    urban: { name: 'Open field', hard: 0.6, dust: true, grass: true, outfield: true },
    desert: { name: 'Desert sand', hard: 0.65, dust: true, outfield: true },
    sea: { name: 'Open sea', hard: 0.4, water: true, outfield: true },
  };
  const SEA_Y = -0.32, FLOAT_Y = SEA_Y - 0.15;   // a body floats half under the surface

  // seeded value noise, so a course looks the same every visit
  let seed = 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7 + seed * 0.001) * 43758.5453; return s - Math.floor(s); };
  function noise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function fbm(x, y, oct = 5) { let s = 0, a = 0.5; for (let i = 0; i < oct; i++) { s += a * noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.3; a *= 0.5; } return s; }
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // how far the course's own geometry reaches along a direction from the centre (slab test against each footprint box)
  function reach(boxes, cx, cz, dx, dz) {
    let best = 0;
    for (const b of boxes) {
      let t0 = -Infinity, t1 = Infinity;
      for (const [o, d, lo, hi] of [[cx, dx, b[0], b[1]], [cz, dz, b[2], b[3]]]) {
        if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) { t1 = -1; break; } continue; }
        let a = (lo - o) / d, c = (hi - o) / d; if (a > c) [a, c] = [c, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, c);
      }
      if (t1 >= Math.max(t0, 0)) best = Math.max(best, t1);
    }
    return best;
  }

  function heightFn(cfg, pal) {
    const [m0, m1] = cfg.mtnR ?? [250, 390];
    return (x, z, r, u) => {
      const hills = smooth(6, 60, u) * cfg.hills * (0.25 + 0.75 * fbm(x * 0.011, z * 0.011, 4));
      let ridge = 1 - Math.abs(2 * fbm(x * 0.0065 + 40, z * 0.0065 - 13, 5) - 1);
      ridge = ridge * ridge * (0.55 + 0.45 * fbm(x * 0.002, z * 0.002, 2));
      let m = smooth(m0, m1, r) * cfg.mtn * ridge;
      if (pal.mesa) m = m * 0.4 + Math.round(m / 26) * 26 * 0.6;
      return hills + m + (fbm(x * 0.05, z * 0.05, 2) - 0.5) * 1.6 * smooth(0, 30, u);
    };
  }

  function terrain(cfg, pal, boxes, cx, cz, baseY) {
    const SEG_A = 140, SEG_R = 36, H = heightFn(cfg, pal);
    const RING = Array.from({ length: SEG_R + 1 }, (_, j) => Math.pow(j / SEG_R, 1.7));
    const pos = new Float32Array((SEG_A + 1) * (SEG_R + 1) * 3), col = new Float32Array(pos.length);
    const C = k => new THREE.Color(pal[k]);
    const low = C('low'), hill = C('hill'), hill2 = C('hill2'), forest = C('forest'), rock = C('rock'), snow = pal.snow ? C('snow') : null, c = new THREE.Color();
    const rins = [];
    for (let i = 0; i <= SEG_A; i++) {
      const a = i / SEG_A * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
      const rin = clamp(reach(boxes, cx, cz, dx, dz) - 3, 30, 190); rins.push(rin);
      for (let j = 0; j <= SEG_R; j++) {
        const r = rin + (OUTER - rin) * RING[j], u = r - rin;
        const x = cx + dx * r, z = cz + dz * r, h = H(x, z, r, u);
        const k = (i * (SEG_R + 1) + j) * 3;
        pos[k] = x; pos[k + 1] = baseY + h; pos[k + 2] = z;
        // ground tint near the course, grass with patches on the hills, forest bands, rock on the peaks, snow on top
        const patch = noise(Math.floor(x / 34) * 3.1, Math.floor(z / 26) * 1.7);       // field patchwork on the flats
        c.copy(low).lerp(patch > 0.62 ? hill2 : patch < 0.25 ? forest : low, 0.5 * (1 - smooth(20, 90, u)) * smooth(4, 14, u));
        c.lerp(fbm(x * 0.03, z * 0.03, 3) > 0.5 ? hill2 : hill, smooth(10, 60, u));
        if (pal.trees) c.lerp(forest, smooth(0.52, 0.66, fbm(x * 0.018 + 7, z * 0.018, 4)) * smooth(10, 50, u) * 0.85);
        c.lerp(rock, smooth(28, 70, h) * 0.9);
        if (snow) c.lerp(snow, smooth(pal.snowLine - 12, pal.snowLine + 14, h + (noise(x * 0.04, z * 0.04) - 0.5) * 18));
        col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
      }
    }
    const idx = [];
    for (let i = 0; i < SEG_A; i++) for (let j = 0; j < SEG_R; j++) {
      const a = i * (SEG_R + 1) + j, b = a + SEG_R + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const land = pos.slice(), hills = [];
    // The solid hills, in wedges: one ring-shaped mesh would have a bounding box over the whole course, and the
    // physics would test every rider part against it on every step.
    const WEDGE = 14, J0 = 2, J1 = 20;
    for (let i0 = 0; i0 < SEG_A; i0 += WEDGE) {
      const v = [], f = [], n = J1 - J0 + 1;
      for (let i = 0; i <= WEDGE; i++) for (let j = J0; j <= J1; j++) {
        const k = ((i0 + i) * (SEG_R + 1) + j) * 3; v.push(pos[k], pos[k + 1], pos[k + 2]);
        if (i < WEDGE && j < J1) { const a = i * n + j - J0, b = a + n; f.push(a, b, a + 1, b, b + 1, a + 1); }
      }
      hills.push([new Float32Array(v), new Uint32Array(f)]);
    }
    // Small venues stop well inside the first ring. A flat apron carries the ground back under their floor.
    const inner = pos.length / 3, apron = [], tint = [];
    for (let i = 0; i <= SEG_A; i++) {
      const a = i / SEG_A * Math.PI * 2, r = rins[i] > 30 ? rins[i] : 12;
      apron.push(cx + Math.cos(a) * r, baseY, cz + Math.sin(a) * r); tint.push(low.r, low.g, low.b);
      if (i < SEG_A) { const a0 = inner + i, b0 = a0 + 1, a1 = i * (SEG_R + 1), b1 = a1 + SEG_R + 1; idx.push(a0, b0, a1, b0, b1, a1); }
    }
    // Height of the drawn surface, not of the function behind it: the far rings are too coarse to follow every fold.
    function heightAt(x, z) {
      const dx = x - cx, dz = z - cz, r = Math.hypot(dx, dz);
      if (r <= 30) return baseY;
      const f = (Math.atan2(dz, dx) / (Math.PI * 2) + 1) % 1 * SEG_A, i = Math.min(SEG_A - 1, Math.floor(f));
      const along = i => {
        const s = (r - rins[i]) / (OUTER - rins[i]);
        if (s <= 0) return baseY;
        const at = Math.min(SEG_R, Math.pow(s, 1 / 1.7) * SEG_R), j = Math.min(SEG_R - 1, Math.floor(at)), k = i * (SEG_R + 1) + j;
        const t = clamp((s - RING[j]) / (RING[j + 1] - RING[j]), 0, 1);
        return land[k * 3 + 1] * (1 - t) + land[k * 3 + 4] * t;
      };
      return along(i) * (1 - f + i) + along(i + 1) * (f - i);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...pos, ...apron]), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array([...col, ...tint]), 3));
    g.setIndex(idx); g.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: 0.5, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 });
    thinFog(mat);
    const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = false; mesh.name = 'backdrop-terrain';
    return { mesh, H, rins, heightAt, hills };
  }

  // Solid ground around the course, so nobody falls out of the world: flat slabs with the course's own floors cut
  // out, plus the hills. enterOutfield (40-physics.js) puts it in the world once somebody reaches the edge.
  function outfield(surf, cx, cz, top, hills = []) {
    const floors = [];
    let open = [[cx - OUTER, cx + OUTER, cz - OUTER, cz + OUTER]];
    for (const { desc } of STATIC) {
      const h = desc.shape.halfExtents, p = desc.translation, q = desc.rotation;
      if (!h || Math.abs(q.w) < 0.9999 || Math.abs(p.y + h.y) > 0.07 || h.x * h.z < 5) continue;
      const x0 = p.x - h.x, x1 = p.x + h.x, z0 = p.z - h.z, z1 = p.z + h.z;
      floors.push([x0, x1, z0, z1]);
      open = open.flatMap(([a, b, c, d]) => {
        if (x0 >= b || x1 <= a || z0 >= d || z1 <= c) return [[a, b, c, d]];
        const l = Math.max(a, x0), r = Math.min(b, x1);
        return [[a, l, c, d], [r, b, c, d], [l, r, c, z0], [l, r, z1, d]].filter(([a, b, c, d]) => b - a > 0.01 && d - c > 0.01);
      });
    }
    const ground = [
      ...open.map(([a, b, c, d]) => RAPIER.ColliderDesc.cuboid((b - a) / 2, 3, (d - c) / 2).setTranslation((a + b) / 2, top - 3, (c + d) / 2)),
      ...hills.map(([v, f]) => RAPIER.ColliderDesc.trimesh(v, f, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES)),
    ];
    for (const desc of ground) desc.setFriction(0.8);
    courseGroup.userData.outfield = { surf, top, floors, ground };
  }

  // the scene fog is tuned for the course; the backdrop takes 70% of it so ridgelines stay readable
  function thinFog(mat) {
    const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey.bind(mat);
    mat.onBeforeCompile = (sh, r) => {
      prev.call(mat, sh, r);
      sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', `#ifdef USE_FOG
      float fogF = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth * 0.5 );
      gl_FragColor.rgb = mix( gl_FragColor.rgb, ffFogTint( fogColor ), fogF );
    #endif`);
    };
    mat.customProgramCacheKey = () => 'thinFog|' + prevKey();
    return mat;
  }
  function trees(pal, H, heightAt, rins, cx, cz, count) {
    const ni = list => mergeGeometries(list.map(g => g.index ? g.toNonIndexed() : g));
    const pine = ni([new THREE.ConeGeometry(1.5, 4.6, 5).translate(0, 3.5, 0), new THREE.CylinderGeometry(0.22, 0.3, 1.4, 5).translate(0, 0.7, 0)]);
    const round = ni([new THREE.IcosahedronGeometry(1.9, 0).translate(0, 3.4, 0), new THREE.CylinderGeometry(0.25, 0.32, 1.8, 5).translate(0, 0.9, 0)]);
    // Both geometries are non-indexed. Bake one face normal per triangle once.
    // Screen-space flat shading can get a zero cross product on subpixel foliage,
    // producing invalid HDR values at the top of the mall bail view.
    pine.computeVertexNormals(); round.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.95 }); thinFog(mat);
    const out = [];
    for (const [geo, share] of [[pine, 0.55], [round, 0.45]]) {
      const im = new THREE.InstancedMesh(geo, mat, Math.ceil(count * share)); let n = 0;
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
      for (let tries = 0; tries < count * 8 && n < im.count; tries++) {
        const a = rnd() * Math.PI * 2, i = Math.round(a / (Math.PI * 2) * (rins.length - 1)), rin = rins[i];
        const r = rin + 12 + Math.pow(rnd(), 1.4) * 230, u = r - rin, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
        if (fbm(x * 0.018 + 7, z * 0.018, 4) < 0.5 + rnd() * 0.08) continue;   // clumps where the colour map has forest
        const h = H(x, z, r, u); if (h > 60) continue;
        const k = 0.9 + rnd() * 0.9;
        m.compose(p.set(x, heightAt(x, z) - 0.3, z), q.setFromAxisAngle(_v.set(0, 1, 0), rnd() * 6.28), s.set(k, k * (0.85 + rnd() * 0.4), k));
        im.setMatrixAt(n, m); // brightness varies by a factor: an HSL lightness offset works in linear colour, where a dark green is so close to
        // zero that a small negative offset turned some trees black
        im.setColorAt(n, c.setHex(pal.forest).offsetHSL((rnd() - 0.5) * 0.04, 0, 0).multiplyScalar(0.8 + rnd() * 0.4)); n++;
      }
      im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.frustumCulled = false; out.push(im);
    }
    return out;
  }

  function city(cfg, H, cx, cz, baseY) {
    const { a, spread, r: [r0, r1], n, h: [h0, h1] } = cfg.city;
    const mats = [MAT.cityA, MAT.cityB, MAT.cityC, MAT.cityD].map(m => { const c = cityFacade(m.clone()); c.color.multiplyScalar(0.85); return thinFog(c); }), groups = mats.map(() => []);
    for (let i = 0; i < n; i++) {
      const ang = a + (rnd() * 2 - 1) * spread, r = r0 + rnd() * (r1 - r0);
      const centre = 1 - Math.abs(ang - a) / spread;                         // tallest in the middle of the cluster
      const w = 9 + rnd() * 14, d = 9 + rnd() * 14, h = h0 + (h1 - h0) * Math.pow(rnd(), 1.4) * (0.45 + 0.55 * centre);
      const x = cx + Math.cos(ang) * r, z = cz + Math.sin(ang) * r, y = baseY + H(x, z, r, 200) - 3;
      const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * w / 12, uv.getY(k) * h / 12);
      geo.rotateY(rnd() * 3); geo.translate(x, y + h / 2, z);
      const mi = Math.floor(rnd() * mats.length); groups[mi].push(geo);
      if (h > 50 && rnd() < 0.55) { const g2 = new THREE.BoxGeometry(w * 0.55, h * 0.22, d * 0.55); g2.translate(x, y + h + h * 0.11, z); groups[mi].push(g2); }
      if (h > 70 && rnd() < 0.6) groups[mi].push(new THREE.CylinderGeometry(0.25, 0.4, h * 0.25, 5).translate(x, y + h * 1.3, z));
    }
    return groups.map((list, i) => list.length ? new THREE.Mesh(mergeGeometries(list.map(g => g.index ? g.toNonIndexed() : g)), mats[i]) : null).filter(Boolean);
  }

  // footprint boxes collected by addStatic while a course builds
  function build(course, boxes) {
    const cfg = CONFIG[course.id] ?? CONFIG.plaza, pal = PALETTES[cfg.palette];
    seed = [...course.id].reduce((s, ch) => (s * 31 + ch.charCodeAt(0)) % 2147483647, 7) || 1;
    const near = boxes.filter(b => Math.hypot((b[0] + b[1]) / 2, (b[2] + b[3]) / 2) < 200 && b[1] - b[0] < 300 && b[3] - b[2] < 300);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const b of near) { x0 = Math.min(x0, b[0]); x1 = Math.max(x1, b[1]); z0 = Math.min(z0, b[2]); z1 = Math.max(z1, b[3]); }
    const cx = near.length ? (x0 + x1) / 2 : 0, cz = near.length ? (z0 + z1) / 2 : 0, baseY = (cfg.y ?? 0) - 0.06;
    const group = new THREE.Group(); group.name = 'backdrop';
    if (course.id === 'cruise') {
      const oceanMat = std(0x176b91, .34, .12);
      const prev = oceanMat.onBeforeCompile, key = oceanMat.customProgramCacheKey.call(oceanMat);
      oceanMat.customProgramCacheKey = () => key + '|ocean';
      oceanMat.onBeforeCompile = function (sh, r) {
        prev.call(this, sh, r);
        sh.uniforms.uTime = seaTime;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOceanW;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvOceanW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec3 vOceanW;')
          .replace('#include <map_fragment>', `#include <map_fragment>
          // World-space swells cross at an angle. Fade the short glints
          // before they cover less than a pixel near the horizon.
          vec2 sea = vOceanW.xz;
          float detail = 1.0 - smoothstep(0.17, 0.88, length(fwidth(sea)));
          vec3 phase = vec3(dot(sea, vec2(.31,.18)), dot(sea, vec2(-.42,.57)), dot(sea, vec2(.86,.92)))
                     + uTime * vec3(1.12,-1.49,1.72);
          vec3 wave = sin(phase);
          float swell = dot(wave, vec3(.51,.32,.17*detail));
          float crest = smoothstep(.62,.99,swell);
          float wake = (1.0-smoothstep(0.0,5.2,abs(abs(sea.x)-14.15-.34*wave.y)))
                     * (1.0-smoothstep(22.0,37.0,abs(sea.y)));
          float froth = wake * smoothstep(-.52,.92, wave.z + .38*sin(sea.y*2.6-uTime*3.5) + .37*wave.x);
          diffuseColor.rgb += vec3(.004,.052,.049)*swell;
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.62,.92,.99),detail*(.15*crest+.5*froth));`)
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          vec3 slope = cos(phase)*vec3(.046,.036,.028*detail);
          vec3 ripple = vec3(slope.x-slope.y+slope.z,0.0,.56*slope.x+slope.y+slope.z);
          normal = normalize(normal + mat3(viewMatrix) * ripple * (.28+.72*detail));`);
      };
      const ocean = new THREE.Mesh(new THREE.PlaneGeometry(560, 560), oceanMat);
      ocean.name = 'ocean';
      ocean.rotation.x = -Math.PI / 2;
      ocean.position.set(cx, SEA_Y, cz);
      group.add(ocean); courseGroup.add(group);
      courseGroup.userData.backdropCentre = new THREE.Vector3(cx, SEA_Y, cz);
      outfield(OUTFIELD.sea, cx, cz, FLOAT_Y);
      return;
    }
    const t = terrain(cfg, pal, near, cx, cz, baseY); group.add(t.mesh);
    if (pal.trees) for (const im of trees(pal, t.H, t.heightAt, t.rins, cx, cz, (currentQuality === 'performance' || currentQuality === 'stable') ? 260 : 520)) group.add(im);
    if (cfg.city) for (const m of city(cfg, t.H, cx, cz, baseY)) group.add(m);
    group.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    courseGroup.add(group);
    courseGroup.userData.backdropCentre = new THREE.Vector3(cx, baseY, cz);
    courseGroup.userData.landAt = t.heightAt;
    outfield(OUTFIELD[cfg.palette], cx, cz, baseY, t.hills);
  }

  // ---------- birds: a few flocks gliding and flapping over the course ----------
  const FLOCKS = 3, PER = 7;
  const wing = new THREE.BufferGeometry();
  wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.18, -0.75, 0.04, -0.12, 0, 0, -0.1, 0, 0, 0.18, 0, 0, -0.1, 0.75, 0.04, -0.12], 3));
  wing.computeVertexNormals();
  const phase = new Float32Array(FLOCKS * PER).map(() => Math.random() * 6.28);
  wing.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1));
  const birdUniforms = { uTime: { value: 0 } };
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x2b2d33, side: THREE.DoubleSide });
  birdMat.onBeforeCompile = sh => {
    sh.uniforms.uTime = birdUniforms.uTime;
    sh.vertexShader = 'uniform float uTime; attribute float aPhase;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n float flap = sin(uTime * 8.5 + aPhase); flap = flap * step(0.0, sin(uTime * 0.7 + aPhase * 3.0) + 0.35);\n transformed.y += abs(position.x) * flap * 0.55;');
  };
  const birds = new THREE.InstancedMesh(wing, birdMat, FLOCKS * PER);
  birds.frustumCulled = false; birds.scale.setScalar(1.6);
  scene.add(birds);
  const flocks = Array.from({ length: FLOCKS }, (_, f) => ({
    r: 28 + f * 17, h: 24 + f * 7, speed: (0.05 + f * 0.012) * (f % 2 ? -1 : 1), a: f * 2.1,
    offs: Array.from({ length: PER }, (_, i) => new THREE.Vector3((i % 2 ? 1 : -1) * Math.ceil(i / 2) * 1.6, rand(-0.6, 0.6), -Math.ceil(i / 2) * 1.4)),
  }));
  const _bm = new THREE.Matrix4(), _bq = new THREE.Quaternion(), _bp = new THREE.Vector3(), _bs = new THREE.Vector3(1, 1, 1), _up = new THREE.Vector3(0, 1, 0);
  function update(dt) {
    skyUniforms.uTime.value += dt;
    if (activeCourse.id === 'cruise') {
      if (G.state === 'title' || G.state === 'aim') seaStart = skyUniforms.uTime.value;
      sea(seaStart + G.simT);
    }
    birdUniforms.uTime.value += dt;
    const c = courseGroup?.userData.backdropCentre;
    birds.visible = !!c;
    if (!c) return;
    let n = 0;
    for (const f of flocks) {
      f.a += f.speed * dt;
      const yaw = Math.atan2(-Math.sin(f.a) * Math.sign(f.speed), Math.cos(f.a) * Math.sign(f.speed));
      _bq.setFromAxisAngle(_up, yaw);
      for (const o of f.offs) {
        _bp.copy(o).applyQuaternion(_bq).add(_v.set(c.x + Math.cos(f.a) * f.r, f.h + Math.sin(f.a * 3 + o.x) * 1.2, c.z + 25 + Math.sin(f.a) * f.r));
        _bm.compose(_bp.divideScalar(1.6), _bq, _bs); birds.setMatrixAt(n++, _bm);
      }
    }
    birds.instanceMatrix.needsUpdate = true;
  }
  return { build, update, sea, get seaTime() { return seaTime.value; } };
})();
