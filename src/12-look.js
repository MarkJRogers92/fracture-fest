// ---------- Look: baked shading for code-built geometry ----------
// Painted-light cues that cost nothing per frame: each piece darkens toward its own base (a soft contact occlusion),
// faces that point down sit in shadow, and tall pieces get a gentle top-to-bottom gradient. Written once into a
// per-vertex colour, which the material multiplies with its own colour.
const Look = (() => {
  let shaded = 0;
  const copies = new WeakMap();

  function bake(geometry, { base = 0.32, reach = 0.5, under = 0.3, grad = 0.1 } = {}) {
    const p = geometry.attributes.position, nrm = geometry.attributes.normal, n = p.count;
    let col = geometry.attributes.color;
    if (!col) { col = new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3); geometry.setAttribute('color', col); }
    geometry.computeBoundingBox();
    const b = geometry.boundingBox, h = b.max.y - b.min.y;
    // flat pieces (paving, road) take no base darkening; small ones take less of it and over a shorter reach
    const k = clamp((h - 0.05) / 0.4, 0, 1), span = Math.max(0.02, Math.min(reach, h * 0.6));
    for (let i = 0; i < n; i++) {
      // only upright faces darken toward the base: a ramp's or a step's walkable top stays even with the paving it meets
      const y = p.getY(i) - b.min.y, t = clamp(y / span, 0, 1), ny = nrm ? nrm.getY(i) : 0;
      const side = 1 - clamp((ny - 0.45) / 0.4, 0, 1);
      let s = 1 - base * k * side * (1 - t) * (1 - t);
      s *= 1 - under * Math.max(0, -ny);
      if (h > 1.5) s *= 1 - grad * side + grad * side * (y / h);
      col.setXYZ(i, col.getX(i) * s, col.getY(i) * s, col.getZ(i) * s);
    }
    col.needsUpdate = true;
    shaded++;
    return geometry;
  }

  // a copy of a shared material that reads the baked colour; the original stays as it was for everything else
  function shadedMat(material) {
    if (material.vertexColors) return material;
    let copy = copies.get(material);
    if (!copy) {
      copy = material.clone();
      copy.vertexColors = true; copy.userData.lookShaded = true;
      copy.onBeforeCompile = material.onBeforeCompile;   // clone() leaves shader hooks behind
      if (material.hasOwnProperty('customProgramCacheKey')) copy.customProgramCacheKey = material.customProgramCacheKey;
      copies.set(material, copy);
    }
    return copy;
  }

  // shade every mesh under root that uses one of mats, then switch those materials to read the colour; for a
  // ride's or the rider's own materials, which nothing outside root uses (repaints keep working on the same object)
  function shadeGroup(root, mats, opts) {
    const done = new Set();
    root.traverse(o => {
      if (!(o.isMesh || o.isInstancedMesh) || !mats.includes(o.material) || done.has(o.geometry)) return;
      done.add(o.geometry); bake(o.geometry, opts);
    });
    for (const m of mats) { m.vertexColors = true; m.needsUpdate = true; }
  }

  // a box with bevelled edges (44 triangles), so props catch a highlight along their edges instead of meeting the light
  // as flat cards. The bevel strips take the normals of the two faces they join, so the edge shades as if rounded.
  // Boxes thinner than 10 cm keep plain edges (a bevel that small does not show). Counted per course for the test.
  const bevelled = {};
  let course = '';
  function bevelBox(w, h, d, r) {
    const half = [w / 2, h / 2, d / 2], inner = half.map(v => v - r);
    const pos = [], nrm = [], uv = [];
    const vert = (sg, ns) => {   // sg: signs of the inner corner; ns: the axis normal this vertex takes
      const n = [0, 0, 0]; n[ns[0]] = ns[1];
      const p = [0, 1, 2].map(a => sg[a] * inner[a] + r * n[a]);
      pos.push(...p); nrm.push(...n);
      const [u, v] = ns[0] === 0 ? [2, 1] : ns[0] === 1 ? [0, 2] : [0, 1];
      uv.push(p[u] / (2 * half[u]) + 0.5, p[v] / (2 * half[v]) + 0.5);
      return p;
    };
    const poly = list => {   // a triangle or quad, wound to face outward
      const at = pos.length;
      const ps = list.map(([sg, ns]) => vert(sg, ns));
      const tri = ps.length === 3 ? [[0, 1, 2]] : [[0, 1, 2], [0, 2, 3]];
      const e1 = [0, 1, 2].map(a => ps[1][a] - ps[0][a]), e2 = [0, 1, 2].map(a => ps[2][a] - ps[0][a]);
      const c = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const mid = [0, 1, 2].map(a => ps.reduce((t, q) => t + q[a], 0));
      const flip = c[0] * mid[0] + c[1] * mid[1] + c[2] * mid[2] < 0;
      const P = pos.splice(at), N = nrm.splice(at), U = uv.splice(at / 3 * 2);
      for (const t of tri) for (const i of flip ? [t[0], t[2], t[1]] : t) {
        pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); nrm.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); uv.push(U[i * 2], U[i * 2 + 1]);
      }
    };
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
      const b = (a + 1) % 3, c = (a + 2) % 3, sg = (sb, sc) => { const g = [0, 0, 0]; g[a] = s; g[b] = sb; g[c] = sc; return g; };
      poly([[sg(-1, -1), [a, s]], [sg(1, -1), [a, s]], [sg(1, 1), [a, s]], [sg(-1, 1), [a, s]]]);            // face
      for (const t of [-1, 1]) {                                                                                   // edge to face (b, t)
        const g0 = sg(t, -1), g1 = sg(t, 1);
        if (a < b || b === 0 && a === 2) poly([[g0, [a, s]], [g1, [a, s]], [g1, [b, t]], [g0, [b, t]]]);
      }
    }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) poly([[[sx, sy, sz], [0, sx]], [[sx, sy, sz], [1, sy]], [[sx, sy, sz], [2, sz]]]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return g;
  }
  function box(w, h, d, { r } = {}) {
    const m = Math.min(w, h, d);
    if (m < 0.1) return new THREE.BoxGeometry(w, h, d);
    bevelled[course] = (bevelled[course] || 0) + 1;
    return bevelBox(w, h, d, Math.min(r ?? m * 0.08, 0.05, m * 0.45));
  }

  return { bake, shaded: shadedMat, shadeGroup, box, set course(id) { course = id; }, debug: () => ({ shaded, bevelled: { ...bevelled } }) };
})();
