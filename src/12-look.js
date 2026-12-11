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

  return { bake, shaded: shadedMat, shadeGroup, debug: () => ({ shaded }) };
})();
