// ---------- Look: baked shading for code-built geometry ----------
// Painted-light cues that cost nothing per frame: each piece darkens toward its own base (a soft contact occlusion),
// faces that point down sit in shadow, and tall pieces get a gentle top-to-bottom gradient. Written once into a
// per-vertex colour, which the material multiplies with its own colour.
const Look = (() => {
  let shaded = 0;
  const copies = new WeakMap();

  function bake(geometry, { base = 0.32, reach = 0.5, under = 0.3, grad = 0.1 } = {}) {
    if (geometry.userData.lookBaked) return geometry;   // a geometry shared by two pieces is darkened once
    geometry.userData.lookBaked = true;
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
      // Reflected skylight keeps the shadowed edges of props cool.
      const cool = (1-s)*.13;
      col.setXYZ(i, col.getX(i)*s*(1-cool), col.getY(i)*s, col.getZ(i)*s*(1+cool));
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
      if (Lighting.registered(material)) Lighting.register(copy);   // lit windows follow the clock on the copy too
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

  // ---- soft contact shadows: a dark blur on the ground under things that touch it, all in one draw call. They fill
  // the gap where shadow maps are off (the phone setting) and soften the contact where they are on.
  const MAX_CONTACTS = 160, FADE_H = 2.5;   // props, characters, the ride and rider, and the crowd's feet
  const entries = [];
  let mesh = null, shown = 0, baseOpacity = 0.3;
  const v = new THREE.Vector3(), m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3();
  function makeMesh() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    // three.js reads an alpha map's green channel, so the falloff is drawn white → black, not in the canvas alpha
    g.addColorStop(0, '#fff'); g.addColorStop(.25,'#e0e0e0'); g.addColorStop(.53,'#777'); g.addColorStop(.82,'#181818'); g.addColorStop(1, '#000');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.MeshBasicMaterial({ color: 0x121529, alphaMap: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const shade = new THREE.InstancedBufferAttribute(new Float32Array(MAX_CONTACTS), 1);
    mat.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aShade;\nvarying float vShade;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShade = aShade;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vShade;')
        .replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\ndiffuseColor.a *= vShade;');
    };
    mat.customProgramCacheKey = () => 'lookContact';
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    geo.setAttribute('aShade', shade);
    mesh = new THREE.InstancedMesh(geo, mat, MAX_CONTACTS);
    mesh.name = 'contact-shadows'; mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.count = 0;
    mesh.castShadow = mesh.receiveShadow = false;
    scene.add(mesh);
  }
  const contact = {
    // radius in metres, or a function returning it; rest = height of the object's origin above its own base
    // (measured from its bounds when left out); course = the course id it belongs to (left out: everywhere)
    // floor = a fixed ground height for things standing on decks the course's ground function does not know about
    add(obj, radius, name = '', { rest, course: courseId = '', when = null, floor, fade = FADE_H, weight = 1 } = {}) {
      if (rest === undefined || radius == null) {
        const b = new THREE.Box3().setFromObject(obj), o = obj.getWorldPosition(new THREE.Vector3());
        if (rest === undefined) rest = b.isEmpty() ? 0 : Math.max(0, o.y - b.min.y);
        if (radius == null) radius = b.isEmpty() ? 0.4 : Math.max(b.max.x - b.min.x, b.max.z - b.min.z) * 0.58;
      }
      const e = { obj, radius, name, rest, course: courseId, when, floor, fade, weight, x: 0, y: 0, z: 0, height: 0, opacity: 0 };
      entries.push(e); return e;
    },
    remove(obj) { for (let i = entries.length - 1; i >= 0; i--) if (entries[i].obj === obj) entries.splice(i, 1); },
    clear(courseId) { for (let i = entries.length - 1; i >= 0; i--) if (entries[i].course && entries[i].course === courseId) entries.splice(i, 1); },
  };
  // on a smooth slope the patch lies along the surface; across a step (the two sides disagree) it stays flat
  const up = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3(), qt = new THREE.Quaternion();
  function slope(a, c, b, d) {
    const lo = c - a, hi = b - c;
    return Math.abs(hi - lo) < 0.12 * d + 0.02 ? (b - a) / (2 * d) : 0;
  }
  function tilt(x, z, g, r) {
    const d = Math.max(0.15, r);
    const sx = slope(groundAt(x - d, z), g, groundAt(x + d, z), d), sz = slope(groundAt(x, z - d), g, groundAt(x, z + d), d);
    if (!sx && !sz) return q0;
    return qt.setFromUnitVectors(up, nrm.set(-sx, 1, -sz).normalize());
  }
  const shadowStretch = new THREE.Matrix4();
  const live = o => { for (; o; o = o.parent) { if (!o.visible) return false; if (o === scene) return true; } return false; };
  const active = e => (!e.course || e.course === activeCourse.id) && (!e.when || e.when()) && live(e.obj);
  function update() {
    if (!mesh) makeMesh();
    baseOpacity = (settings.quality === 'performance' || settings.quality === 'stable') ? 0.55 : 0.3;
    if (xray) sunTint.value.setRGB(0, 0, 0); else sunTint.value.copy(sun.color);   // x-ray reads flat: no sun edge
    const shade = mesh.geometry.attributes.aShade;
    // A short, soft tail points away from the key. Apply the stretch
    // in the local tangent plane so the far edge stays on ramps.
    const stretch = (baseOpacity > .4 ? .44 : .18) * (1-SUN_DIR.y);
    const x = SUN_DIR.x, z = SUN_DIR.z;
    shadowStretch.set(1+stretch*x*x,0,stretch*x*z,-.43*stretch*x,
                      0,1,0,0,stretch*x*z,0,1+stretch*z*z,-.43*stretch*z,0,0,0,1);
    let i = 0; shown = 0;
    for (const e of entries) {
      if (!active(e)) continue;
      e.obj.getWorldPosition(v);
      const ground = e.floor ?? groundAt(v.x, v.z), h = v.y - e.rest - ground, k = clamp(1 - h / e.fade, 0, 1);
      e.x = v.x; e.y = ground; e.z = v.z; e.height = h; e.opacity = baseOpacity * k * e.weight;
      if (i >= MAX_CONTACTS || k <= 0 || !Number.isFinite(ground)) continue;
      const r = (typeof e.radius === 'function' ? e.radius() : e.radius) * 2 * (1 + .25 * (1-k));
      // The liner can roll beneath a stationary foot, even on the
      // centreline where the sampled height is constant.
      if (!e.q || activeCourse.id === 'cruise' || Math.abs(e.qx - v.x) + Math.abs(e.qz - v.z) > 0.02) {
        e.q = (e.q || new THREE.Quaternion()).copy(e.floor == null ? tilt(v.x, v.z, ground, r * 0.5) : q0);
        e.qx = v.x; e.qz = v.z;
      }
      m4.compose(p3.set(v.x, ground + 0.015, v.z), e.q, s3.set(r, 1, r));
      m4.multiply(shadowStretch);
      mesh.setMatrixAt(i, m4); shade.setX(i, k * e.weight); i++; shown++;
    }
    mesh.count = i; mesh.instanceMatrix.needsUpdate = true; shade.needsUpdate = true;
    mesh.material.opacity = baseOpacity;
  }
  function contactDebug() {
    const list = entries.filter(active).map(e => ({ name: e.name, x: e.x, y: e.y, z: e.z, height: e.height, opacity: e.opacity,
      tilt: e.q ? 2 * Math.acos(Math.min(1, Math.abs(e.q.w))) * 180 / Math.PI : 0 }));
    return { count: list.length, shown, cap: MAX_CONTACTS, opacity: baseOpacity, list };
  }

  // ---- rim light: a sun-coloured edge on characters and rides, so they lift off the background (a cheap fresnel
  // term added to the material's own shader; any shader hook it already has keeps running first)
  const sunTint = { value: new THREE.Color(0xffd8a8) };
  let rimmed = 0, xray = false;
  function rim(material, { strength = 0.35 } = {}) {
    if (!material || material.userData.lookRim || !material.isMeshStandardMaterial) return material;
    const prev = material.onBeforeCompile, prevKey = material.customProgramCacheKey.call(material), k = strength.toFixed(3);
    material.onBeforeCompile = function (sh, renderer) {
      prev.call(this, sh, renderer);
      sh.uniforms.lookSun = sunTint;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 lookSun;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance += lookSun * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0) * ${k};`);
    };
    material.customProgramCacheKey = () => prevKey + '|rim' + k;
    material.userData.lookRim = true; material.needsUpdate = true;
    rimmed++;
    return material;
  }
  const rimTree = (root, opts) => root.traverse(o => { if (o.isMesh) for (const m of [o.material].flat()) rim(m, opts); });

  // ---- foliage: the original courses look toward the sun, so every tree shows its shaded side. Let light through the
  // leaves: a warm glow when the sun is behind them, plus a little scattered light all round. The x-ray switches it off.
  const sunAt = { value: SUN_DIR };
  function leafy(material, { glow = 0.5, fill = 0.12 } = {}) {
    if (material.userData.lookLeaf) return material;
    const prev = material.onBeforeCompile, prevKey = material.customProgramCacheKey.call(material), key = glow.toFixed(2) + fill.toFixed(2);
    material.onBeforeCompile = function (sh, renderer) {
      prev.call(this, sh, renderer);
      sh.uniforms.lookSun = sunTint; sh.uniforms.lookSunAt = sunAt;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 lookSun, lookSunAt;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float lookThrough = saturate(dot(-(viewMatrix * vec4(lookSunAt, 0.0)).xyz, normalize(vViewPosition)));
  totalEmissiveRadiance += diffuseColor.rgb * lookSun * (${fill.toFixed(3)} + ${glow.toFixed(3)} * lookThrough * lookThrough);`);
    };
    material.customProgramCacheKey = () => prevKey + '|leaf' + key;
    material.userData.lookLeaf = true; material.needsUpdate = true;
    return material;
  }

  // ---- outlines: an inverted hull, a back-face copy pushed out along the normals (skinned meshes keep their skeleton)
  const outlineMats = new Map(), shells = [];
  let outlinesOn = true;
  function outlineMat(width) {
    if (!outlineMats.has(width)) {
      const m = new THREE.MeshBasicMaterial({ color: 0x2a1a14, side: THREE.BackSide });
      m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += normal * ${width.toFixed(4)};`); };
      m.customProgramCacheKey = () => 'lookOutline' + width;
      outlineMats.set(width, m);
    }
    return outlineMats.get(width);
  }
  function outline(mesh, { width = 0.012 } = {}) {
    const mat = outlineMat(width);
    const shell = mesh.isSkinnedMesh ? new THREE.SkinnedMesh(mesh.geometry, mat) : new THREE.Mesh(mesh.geometry, mat);
    if (mesh.isSkinnedMesh) shell.bind(mesh.skeleton, mesh.bindMatrix);
    shell.castShadow = shell.receiveShadow = false; shell.frustumCulled = mesh.frustumCulled;
    shell.userData.lookOutline = true; shell.visible = outlinesOn; shell.name = (mesh.name || 'mesh') + ' outline';
    mesh.add(shell); shells.push(shell);
    return shell;
  }
  function setOutlines(on) { outlinesOn = on; for (const s of shells) s.visible = on; }

  return {
    rim, rimTree, leafy, outline, setOutlines, sunTint, set xray(on) { xray = !!on; },
    bake, shaded: shadedMat, shadeGroup, box, contact, update, set course(id) { course = id; },
    get contactMesh() { return mesh; },
    debug: () => ({ shaded, bevelled: { ...bevelled }, contacts: contactDebug(), rimmed, outlines: shells.length }),
  };
})();
