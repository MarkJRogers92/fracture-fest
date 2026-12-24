// ================= COURSES =================
const TOP_Y = 4.8, RISE = 0.2, STEP_RUN = 0.42, N1 = 12, N2 = 12, HALF_W = 3.4, LAND = 2.2;
const Z0 = -6, Z1 = Z0 + N1 * STEP_RUN, Z2 = Z1 + LAND, Z3 = Z2 + N2 * STEP_RUN, MID_Y = TOP_Y - N1 * RISE;
const ZE = Z3 + 0.5; // where the grass banks meet the plaza

const SURF = {
  step: { name: 'Concrete steps', hard: 1.0, dust: true },
  deck: { name: 'Upper plaza', hard: 1.0, dust: true },
  ground: { name: 'Paving stones', hard: 1.0, dust: true },
  grass: { name: 'Grass bank', hard: 0.6, dust: true, grass: true },
  wall: { name: 'Stair wall', hard: 1.05, dust: true },
  rail: { name: 'Handrail', hard: 1.2, metal: true },
  can: { name: 'Trash can', hard: 0.7, metal: true },
  cone: { name: 'Traffic cone', hard: 0.35 },
  box: { name: 'Cardboard box', hard: 0.25 },
  bench: { name: 'Bench', hard: 0.9 },
  hydrant: { name: 'Fire hydrant', hard: 1.25, metal: true },
  bollard: { name: 'Bollard', hard: 1.15 },
  planter: { name: 'Planter wall', hard: 1.0, dust: true },
  cart: { name: 'Shopping cart', hard: 0.8, metal: true },
  wheelchair: { name: 'Wheelchair', hard: 0.8, metal: true },
  wagon: { name: "Kids' wagon", hard: 0.75, metal: true },
  chair: { name: 'Office chair', hard: 0.6 },
  scooter: { name: 'Mobility scooter', hard: 0.78, metal: true },
  gurney: { name: 'Hospital gurney', hard: 0.7, metal: true },
  building: { name: 'Building', hard: 1.0 },
  asphalt: { name: 'Yard asphalt', hard: 1.0, dust: true },
  dock: { name: 'Loading deck', hard: 1.0, dust: true },
  drums: { name: 'Cargo barrel', hard: 1.05, metal: true },
  pallet: { name: 'Pallet stack', hard: 0.95, dust: true },
  barrier: { name: 'Concrete barrier', hard: 1.1, dust: true },
};

function stairY(z) {
  if (z < Z0) return TOP_Y;
  if (z < Z1) return TOP_Y - Math.ceil((z - Z0) / STEP_RUN + 1e-6) * RISE;
  if (z < Z2) return MID_Y;
  if (z < Z3) return MID_Y - Math.ceil((z - Z2) / STEP_RUN + 1e-6) * RISE;
  return 0;
}
function plazaGroundAt(x, z) {
  if (z < Z0) return TOP_Y;
  if (Math.abs(x) < HALF_W + 0.45) return stairY(z);
  if (z < ZE) return TOP_Y * (1 - (z - Z0) / (ZE - Z0));
  return 0;
}

// ---------- static geometry batching ----------
const buckets = new Map();
// Printed artwork sits millimetres above its backing. Keep the ink in front
// at grazing angles and at distance without changing its geometry, collision
// or the depth test against passing riders. Used on dedicated materials only.
const INK_DEPTH = { polygonOffset: true, polygonOffsetFactor: -0.25, polygonOffsetUnits: -3 };
function xf(geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _v2.set(sx, sy, sz));
  return geo.applyMatrix4(_m);
}
function boxUV(g, s) { // world-space box projection so textures keep a constant scale
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i) * s, p.getZ(i) * s);
    else if (ax >= az) uv.setXY(i, p.getZ(i) * s, p.getY(i) * s);
    else uv.setXY(i, p.getX(i) * s, p.getY(i) * s);
  }
  uv.needsUpdate = true;
}
// shared facade setup: glass picks up the sky through the roughness map, lit windows glow a little
function cityFacade(m) {
  m.map = TX.windows; m.roughnessMap = TX.windowsRough; m.roughness = 1; m.metalness = 0;
  m.emissive = new THREE.Color(0xffffff); m.emissiveMap = TX.windowsGlow; m.envMapIntensity = 1.3; Lighting.register(m);
  // box UVs put windows on the roof too: upward faces get plain roofing instead
  m.onBeforeCompile = sh => {
    sh.uniforms.ffRank = { value: TX.windowsRank };
    sh.fragmentShader = 'uniform sampler2D ffRank;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float roofK = smoothstep(0.6, 0.8, inverseTransformDirection(normal, viewMatrix).y);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.31, 0.33), roofK);
      roughnessFactor = mix(roughnessFactor, 0.92, roofK);
      // windows switch on in rank order as the light goes; each tile and building shuffles the order so tiles don't repeat
      float ffR = texture2D(ffRank, vEmissiveMapUv).r;
      // A wall exactly on a hash boundary can switch whole windows as the
      // interpolated world coordinate rounds either way during a pan.
      float ffS = ffH(floor(vEmissiveMapUv) + floor((vFFWorld.xz + 0.037) / 37.0) * 7.31);
      ffR = ffR < 0.065 ? ffR : 0.07 + fract((ffR - 0.07) / 0.93 + ffS) * 0.93;
      // Once a pixel covers several panes, use their average illumination
      // instead of rapidly sampling unrelated on/off states from the rank map.
      float ffMinify = smoothstep(0.08, 0.25, length(fwidth(vEmissiveMapUv)));
      totalEmissiveRadiance *= (1.0 - roofK) * mix(step(ffR, ffLit.x), ffLit.x, ffMinify);`);
  };
  m.customProgramCacheKey = () => 'cityFacade';
  return m;
}
// visible boxes get rounded edges, except big slabs (decks, floors) whose flush joints would show as grooves
const propBox = (w, h, d) => Math.min(w, h, d) > 0.6 && Math.max(w, h, d) > 4 ? new THREE.BoxGeometry(w, h, d) : Look.box(w, h, d);
const printedLabels=new WeakMap();
let FOOT = null;   // footprint boxes of the course being built, for the backdrop terrain
function addStatic(geo, mat, { cast = true, receive = true, uv = 0 } = {}) {
  // Keep thin labels above their backing when viewed nearly edge-on.
  // Clone once per ink material so an offset cannot follow it onto walls.
  if(geo.type==='PlaneGeometry'&&mat.map&&!mat.transparent&&!mat.polygonOffset&&!cast){
    if (!printedLabels.has(mat)) {
      const ink = Object.assign(mat.clone(), {polygonOffset:true,polygonOffsetUnits:-4,polygonOffsetFactor:-.12});
      // The shaded material is cloned from this intermediate copy.
      if (Lighting.registered(mat)) Lighting.register(ink);
      printedLabels.set(mat,ink);
    }
    mat=printedLabels.get(mat);
  }
  let g = geo.index ? geo.toNonIndexed() : geo;
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', ...(mat.vertexColors ? ['color'] : [])].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  Look.bake(g); mat = Look.shaded(mat);   // baked base and underside shading; a shaded copy of the shared material
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (uv) boxUV(g, uv);
  if (FOOT) { g.computeBoundingBox(); const b = g.boundingBox; FOOT.push([b.min.x, b.max.x, b.min.z, b.max.z]); }
  const key = mat.uuid + (cast ? 'c' : '') + (receive ? 'r' : '');
  if (!buckets.has(key)) buckets.set(key, { mat, cast, receive, list: [] });
  buckets.get(key).list.push(g);
}
const _bvhSphere = new THREE.Sphere(), _bvhInv = new THREE.Matrix4(), _bvhRay = new THREE.Ray();
const _bvhHit = new THREE.Vector3(), _bvhA = new THREE.Vector3(), _bvhB = new THREE.Vector3(), _bvhC = new THREE.Vector3();
const _bvhStack = [];
function buildStaticBVH(items, depth = 0) {
  const box = new THREE.Box3();
  for (let i = 0; i < items.length; i++) box.union(items[i].box);
  if (items.length <= 2 || depth >= 16) return { box, items };
  const sx = box.max.x - box.min.x, sy = box.max.y - box.min.y, sz = box.max.z - box.min.z;
  const axis = sx >= sy && sx >= sz ? 'x' : sy >= sz ? 'y' : 'z';
  const sorted = items.slice().sort((a, b) => (a.box.min[axis] + a.box.max[axis]) - (b.box.min[axis] + b.box.max[axis]));
  const mid = sorted.length >> 1;
  return { box, left: buildStaticBVH(sorted.slice(0, mid), depth + 1), right: buildStaticBVH(sorted.slice(mid), depth + 1) };
}
function staticBVHRaycast(raycaster, intersects) {
  if (this.material === undefined) return;
  const geometry = this.geometry, bvh = this.userData.bvh;
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  _bvhSphere.copy(geometry.boundingSphere).applyMatrix4(this.matrixWorld);
  if (!raycaster.ray.intersectsSphere(_bvhSphere)) return;
  _bvhInv.copy(this.matrixWorld).invert();
  _bvhRay.copy(raycaster.ray).applyMatrix4(_bvhInv);
  const pos = geometry.attributes.position, arr = pos.array;
  const side = this.material.side;
  const backface = side === THREE.FrontSide;
  const rev = side === THREE.BackSide;
  _bvhStack.length = 0;
  _bvhStack.push(bvh);
  while (_bvhStack.length) {
    const node = _bvhStack.pop();
    if (!_bvhRay.intersectsBox(node.box)) continue;
    if (node.items) {
      for (let k = 0; k < node.items.length; k++) {
        const item = node.items[k];
        if (!_bvhRay.intersectsBox(item.box)) continue;
        const end = item.start + item.count;
        for (let i = item.start; i < end; i += 3) {
          const i0 = i * 3, i1 = i0 + 3, i2 = i0 + 6;
          if (rev) {
            _bvhA.set(arr[i0], arr[i0 + 1], arr[i0 + 2]);
            _bvhB.set(arr[i2], arr[i2 + 1], arr[i2 + 2]);
            _bvhC.set(arr[i1], arr[i1 + 1], arr[i1 + 2]);
          } else {
            _bvhA.set(arr[i0], arr[i0 + 1], arr[i0 + 2]);
            _bvhB.set(arr[i1], arr[i1 + 1], arr[i1 + 2]);
            _bvhC.set(arr[i2], arr[i2 + 1], arr[i2 + 2]);
          }
          if (!_bvhRay.intersectTriangle(_bvhA, _bvhB, _bvhC, backface, _bvhHit)) continue;
          const pt = _bvhHit.clone().applyMatrix4(this.matrixWorld);
          const distance = raycaster.ray.origin.distanceTo(pt);
          if (distance < raycaster.near || distance > raycaster.far) continue;
          const normal = new THREE.Vector3();
          if (rev) THREE.Triangle.getNormal(_bvhA, _bvhC, _bvhB, normal);
          else THREE.Triangle.getNormal(_bvhA, _bvhB, _bvhC, normal);
          intersects.push({
            distance, point: pt,
            face: { a: i, b: i + 1, c: i + 2, normal, materialIndex: 0 },
            faceIndex: i / 3, object: this,
          });
        }
      }
    } else {
      if (node.left) _bvhStack.push(node.left);
      if (node.right) _bvhStack.push(node.right);
    }
  }
}
function flushStatic() {
  for (const b of buckets.values()) {
    const parked = b.list.some(g => g.userData.parked);
    const m = new THREE.Mesh(mergeGeometries(b.list), b.mat);
    // Let camera and crowd rays reject a whole static batch before testing triangles.
    // Leave deforming garage roofs unbounded as they move during crashes and replay.
    if (!parked) {
      m.geometry.computeBoundingBox();
      if (b.list.length > 1 && m.geometry.attributes.position.count > 384) {
        const items = [];
        let start = 0;
        for (let i = 0; i < b.list.length; i++) {
          const g = b.list[i], count = g.attributes.position.count;
          if (!g.boundingBox) g.computeBoundingBox();
          items.push({ start, count, box: g.boundingBox.clone() });
          start += count;
        }
        m.userData.bvh = buildStaticBVH(items);
        m.raycast = staticBVHRaycast;
      }
    }
    if (activeCourse.id === "garage") Cascade.bindCabins(m, b.list);
    m.castShadow = b.cast; m.receiveShadow = b.receive; m.matrixAutoUpdate = false; m.updateMatrix(); m.userData.static = true;
    courseGroup.add(m);
  }
  buckets.clear();
}

// ---------- static physics definitions (rebuilt each run) ----------
let STATIC, PROPS, activeCourse, courseGroup;
const flagTime = { value: 0 }, flagWave = { value: 0 };
function waveFlag(shader, phase) {
  shader.uniforms.flagTime = flagTime;
  shader.uniforms.flagWave = flagWave;
  shader.uniforms.flagPhase = phase;
  shader.vertexShader = `
    uniform float flagTime, flagWave, flagPhase;
    float flagDisplacement(float x) {
      return flagWave * x * (sin(x * 3.2 - flagTime * 5. + flagPhase) * (0.13 / 1.9)
        + sin(x * 6. - flagTime * 7.) * 0.02);
    }
  ` + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    transformed.z += flagDisplacement(position.x);`);
  // Match the slope of the cloth for lighting. The depth material uses the same displacement for its shadow.
  shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
    float flagSlope = (flagDisplacement(position.x + 0.01) - flagDisplacement(position.x - 0.01)) / 0.02;
    objectNormal = normalize(vec3(-flagSlope, 0., 1.));`);
}
function staticBox(cx, cy, cz, hx, hy, hz, surf, rot) {
  const d = RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(cx, cy, cz).setFriction(0.8);
  if (rot) d.setRotation(rot);
  STATIC.push({ desc: d, surf });
}
function staticHull(pts, surf) {
  const d = RAPIER.ColliderDesc.convexHull(new Float32Array(pts));
  if (d) { d.setFriction(0.8); STATIC.push({ desc: d, surf }); }
}
function capsuleBetween(a, b, r) {
  const mid = a.clone().add(b).multiplyScalar(0.5), dir = b.clone().sub(a), len = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir.normalize());
  return { mid, len, q, desc: RAPIER.ColliderDesc.capsule(len / 2, r).setTranslation(mid.x, mid.y, mid.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }) };
}
function staticCyl(x, y, z, hh, r, surf) { STATIC.push({ desc: RAPIER.ColliderDesc.cylinder(hh, r).setTranslation(x, y, z).setFriction(0.7), surf }); }

// ---------- materials ----------
const MAT = {
  conc: std(0xffffff, 0.93, 0, { map: TX.concrete, bumpMap: TX.concreteBump, bumpScale: 1.1 }),
  concWarm: std(0xe8dccb, 0.9, 0, { map: TX.concrete, bumpMap: TX.concreteBump, bumpScale: 1.1 }),
  pavers: std(0xffffff, 0.86, 0, { map: TX.pavers, bumpMap: TX.paversBump, bumpScale: 1.6 }),
  grass: std(0xffffff, 1, 0, { map: TX.grass }),
  brick: std(0xffffff, 0.88, 0, { map: TX.brick, bumpMap: TX.brickBump, bumpScale: 1.4 }),
  paint: std(0xf0c233, 0.55),
  steel: std(0xc9ced6, 0.4, 1),
  darkMetal: std(0x2c3a33, 0.45, 0.7),
  glass: phys(0x203244, { roughness: 0.04, metalness: 0.1, clearcoat: 1, envMapIntensity: 1.6 }),
  bronze: std(0xe0b860, 0.3, 0.85, { map: TX.sign, transparent: true, alphaTest: 0.4, emissive: 0x4a3410, emissiveMap: TX.sign }),
  bark: std(0xffffff, 0.95, 0, { map: TX.bark }),
  leaf: std(0xffffff, 0.85, 0, { vertexColors: true }),
  window: phys(0xffffff, { map: TX.blinds, roughness: 0.06, clearcoat: 1, envMapIntensity: 1.5 }),
  manhole: std(0xffffff, 0.55, 0.35, { map: TX.manhole, alphaTest: 0.5, ...INK_DEPTH }),
  stain: new THREE.MeshStandardMaterial({ map: TX.stain, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }),
  noSkate: std(0xffffff, 0.5, 0, { map: TX.noSkate, ...INK_DEPTH }),
  asphalt: std(0x3b3e42, 0.95),
  aoStrip: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
  leafA: std(0x5f9e3a, 0.85), leafB: std(0x4c8a35, 0.85), leafC: std(0x7aa83f, 0.85), hedge: std(0x3f7a2e, 0.9),
  soil: std(0x4a3626, 1),
  wood: std(0xffffff, 0.7, 0, { map: TX.wood }),
  lampGlass: std(0xfff2c8, 0.3, 0, { emissive: 0xffd28a, emissiveIntensity: 0.15 }),
  red: std(0xc6262e, 0.45, 0.2), white: std(0xf2f2ee, 0.5), black: std(0x1b1d22, 0.6),
  cityA: std(0x9aa8ba, 0.9, 0, { map: TX.windows }), cityB: std(0xb3b6bd, 0.9, 0, { map: TX.windows }),
  hill: std(0x7d9a5c, 1), cloud: std(0xffffff, 1, 0, { emissive: 0xeef3ff, emissiveIntensity: 0.55, fog: false }),
};
for (const k of ['leaf', 'leafA', 'leafB', 'leafC', 'hedge']) Look.leafy(MAT[k], { glow: 0.42, fill: 0.08 });
MAT.cityC = std(0xc9bba6, 0.9, 0, { map: TX.windows }); MAT.cityD = std(0x7f8fa3, 0.6, 0.3, { map: TX.windows });
for (const k of ['cityA', 'cityB', 'cityC', 'cityD']) cityFacade(MAT[k]);
// world-space macro variation (breaks up visible texture tiling) + optional mowing stripes
function macroVar(mat, amt, scl, stripes = 0) {
  const f = x => x.toFixed(4);
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey.call(mat);
  mat.onBeforeCompile = function (sh, renderer) {
    prev.call(this, sh, renderer);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP;
float mvh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float mvn(vec2 p){ vec2 i = floor(p), u = fract(p); u = u*u*(3.-2.*u); return mix(mix(mvh(i), mvh(i+vec2(1,0)), u.x), mix(mvh(i+vec2(0,1)), mvh(i+1.), u.x), u.y); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{ float n = mvn(vWP.xz * ${f(scl)}) * 0.6 + mvn(vWP.xz * ${f(scl * 4)}) * 0.4; diffuseColor.rgb *= 1.0 + (n - 0.5) * ${f(amt)};
  diffuseColor.rgb *= 1.0 + ${f(stripes)} * smoothstep(-0.15, 0.15, sin(vWP.x * 0.75)); }`);
  };
  // each setting gets its own program: without a key, three.js shares one program between every macroVar material
  // with the same maps, and the first one compiled sets the strength for all of them
  mat.customProgramCacheKey = () => `${prevKey}|macro${f(amt)},${f(scl)},${f(scl * 4)},${f(stripes)}`;
  mat.userData.macroVar = true;
}
macroVar(MAT.conc, 0.22, 0.12); macroVar(MAT.concWarm, 0.2, 0.12); macroVar(MAT.pavers, 0.25, 0.09); macroVar(MAT.grass, 0.35, 0.06, 0.07); macroVar(MAT.asphalt, 0.3, 0.1);
// low-strength variation on the remaining large static surfaces: painted metal, walls, plastics (only course
// geometry that never moves, so the world-space noise cannot swim across a moving object)
macroVar(MAT.paint, 0.12, 0.15); macroVar(MAT.darkMetal, 0.14, 0.12); macroVar(MAT.brick, 0.16, 0.08);
macroVar(MAT.red, 0.1, 0.2); macroVar(MAT.white, 0.08, 0.2); macroVar(MAT.black, 0.12, 0.2);

// noise-displaced blob used for foliage, hedges and clouds
function blob(r, detail = 2, amp = 0.18, seed = Math.random() * 100) {
  let g = new THREE.IcosahedronGeometry(r, detail);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    _v.fromBufferAttribute(p, i);
    const n = Math.sin(_v.x * 3.1 + seed) * Math.cos(_v.y * 2.7 + seed * 1.3) + Math.sin(_v.z * 3.7 - seed * 0.7) * 0.6;
    _v.multiplyScalar(1 + n * amp);
    p.setXYZ(i, _v.x, _v.y, _v.z);
  }
  g.computeVertexNormals();
  return g;
}
function tree(x, y, z, s = 1) {
  const h = 2.4 * s;
  addStatic(xf(new THREE.CylinderGeometry(0.11 * s, 0.19 * s, h, 10), x, y + h / 2, z), MAT.bark);
  addStatic(xf(new THREE.CylinderGeometry(0.05 * s, 0.08 * s, 1.1 * s, 6), x + 0.3 * s, y + h * 0.75, z, 0, 0, -0.7), MAT.bark);
  const n = 8 + (Math.random() * 4 | 0);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand(-0.3, 0.3), rr = rand(0.45, 0.95) * s, top = i % 3 === 0;
    addStatic(xf(leafBlob(rand(0.55, 0.8) * s, s), x + Math.cos(a) * rr, y + h + rand(-0.15, 1.0) * s + (top ? 0.4 * s : 0), z + Math.sin(a) * rr), MAT.leaf);
  }
  addStatic(xf(leafBlob(1.0 * s, s), x, y + h + 0.95 * s, z), MAT.leaf);
  if (y < 0.05 && Math.abs(x) < 21 && z > Z3) treeGrate(x, z);
  staticCyl(x, y + h / 2, z, h / 2, 0.17 * s, SURF.building);
}
const LEAF_COLS = [0x5f9e3a, 0x4c8a35, 0x7aa83f, 0x6a9a34, 0x548f3e].map(c => new THREE.Color(c));
function leafBlob(r, s) {
  const g = blob(r, 1, 0.16), p = g.attributes.position, col = new Float32Array(p.count * 3);
  const base = pick(LEAF_COLS).clone().offsetHSL(rand(-0.02, 0.02), 0, 0).multiplyScalar(rand(0.85, 1.15)), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const t = clamp(p.getY(i) / r * 0.5 + 0.5, 0, 1); // 0 = underside, 1 = top
    c.copy(base).multiplyScalar(0.55 + 0.6 * t + rand(-0.05, 0.05));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
function treeGrate(x, z) {
  addStatic(xf(new THREE.RingGeometry(0.22, 0.95, 4, 1), x, 0.008, z, -Math.PI / 2, 0, Math.PI / 4), MAT.darkMetal, { cast: false });
  for (const r of [0.42, 0.62, 0.82]) addStatic(xf(new THREE.RingGeometry(r, r + 0.035, 32), x, 0.011, z, -Math.PI / 2), MAT.steel, { cast: false });
  addStatic(xf(new THREE.CircleGeometry(0.22, 16), x, 0.006, z, -Math.PI / 2), MAT.soil, { cast: false });
}
function farTree(x, z, s) {
  const h = 2.2 * s;
  addStatic(xf(new THREE.CylinderGeometry(0.1 * s, 0.16 * s, h, 6), x, h / 2, z), MAT.bark, { cast: false });
  for (let i = 0; i < 3; i++) addStatic(xf(leafBlob(rand(0.8, 1.1) * s, s), x + rand(-0.5, 0.5) * s, h + rand(0, 0.9) * s, z + rand(-0.5, 0.5) * s), MAT.leaf, { cast: false });
}
function lamp(x, y, z) {
  addStatic(xf(new THREE.CylinderGeometry(0.06, 0.09, 4.2, 12), x, y + 2.1, z), MAT.darkMetal);
  addStatic(xf(new THREE.CylinderGeometry(0.16, 0.2, 0.3, 12), x, y + 0.15, z), MAT.darkMetal);
  addStatic(xf(new THREE.CylinderGeometry(0.22, 0.12, 0.12, 6), x, y + 4.62, z), MAT.darkMetal);
  addStatic(xf(new THREE.CylinderGeometry(0.17, 0.12, 0.42, 6), x, y + 4.36, z), MAT.lampGlass, { cast: false });
  addStatic(xf(new THREE.ConeGeometry(0.26, 0.22, 6), x, y + 4.8, z), MAT.darkMetal);
  staticCyl(x, y + 2.1, z, 2.1, 0.09, SURF.bollard);
}
function bench(x, y, z, ry) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.updateMatrixWorld();
  // The landing bench can splinter. Keep its slats and supports in two batches
  // separate from the scenery. The two unreachable benches stay in the static batch.
  const parts = new Map();
  const add = (geo, mat, px, py, pz, rx = 0) => {
    xf(geo, px, py, pz, rx);
    if (y !== 0) { geo.applyMatrix4(g.matrixWorld); addStatic(geo, mat); return; }
    if (!parts.has(mat)) parts.set(mat, []);
    parts.get(mat).push(Look.bake(geo.index ? geo.toNonIndexed() : geo));
  };
  for (let i = 0; i < 4; i++) add(new RoundedBoxGeometry(1.8, 0.04, 0.1, 2, 0.015), MAT.wood, 0, 0.46, -0.18 + i * 0.12);
  for (let i = 0; i < 2; i++) add(new RoundedBoxGeometry(1.8, 0.1, 0.04, 2, 0.015), MAT.wood, 0, 0.66 + i * 0.13, -0.27, -0.15);
  for (const sx of [-0.8, 0.8]) { add(propBox(0.06, 0.46, 0.5), MAT.darkMetal, sx, 0.23, 0); add(propBox(0.06, 0.45, 0.06), MAT.darkMetal, sx, 0.68, -0.27, -0.15); }
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0));
  staticBox(x, y + 0.3, z, 0.9, 0.3, 0.3, SURF.bench, { x: q.x, y: q.y, z: q.z, w: q.w });
  if (parts.size) {
    const mesh = propMesh(group => {
      for (const [mat, geos] of parts) group.add(new THREE.Mesh(mergeGeometries(geos), Look.shaded(mat)));
    });
    mesh.position.copy(g.position); mesh.quaternion.copy(g.quaternion);
    STATIC.at(-1).fragile = { kind: 'bench', mesh, w: 1.8, h: 0.6, d: 0.54, color: 0xb4783b };
  }
}
function planterBox(x, y, z, w, d) {
  addStatic(xf(new RoundedBoxGeometry(w, 0.6, d, 2, 0.04), x, y + 0.3, z), MAT.concWarm, { uv: 0.5 });
  addStatic(xf(new THREE.BoxGeometry(w - 0.16, 0.02, d - 0.16), x, y + 0.58, z), MAT.soil, { cast: false });
  for (let i = 0; i < Math.max(2, Math.round(w * d * 1.4)); i++) addStatic(xf(blob(rand(0.28, 0.42), 1, 0.2), x + rand(-w / 2 + 0.3, w / 2 - 0.3), y + 0.75, z + rand(-d / 2 + 0.3, d / 2 - 0.3), 0, 0, 0, 1, 0.8, 1), MAT.hedge);
  staticBox(x, y + 0.45, z, w / 2, 0.45, d / 2, SURF.planter);
  flowerSpots.push({ x, y: y + 0.85, z, w: w - 0.4, d: d - 0.4, n: Math.round(w * d * 10) });
}
const flowerSpots = [];
function flowers() {
  let total = 0; for (const f of flowerSpots) total += f.n;
  const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.055, 1), std(0xffffff, 0.6), total);
  const cols = [0xff5d73, 0xffd23f, 0xffffff, 0xff8fd1, 0xb58cff, 0xff7a3d];
  let k = 0;
  for (const f of flowerSpots) for (let i = 0; i < f.n; i++) {
    _m.makeTranslation(f.x + rand(-f.w / 2, f.w / 2), f.y + rand(-0.15, 0.12), f.z + rand(-f.d / 2, f.d / 2));
    im.setMatrixAt(k, _m); im.setColorAt(k, new THREE.Color(pick(cols))); k++;
  }
  im.castShadow = false; courseGroup.add(im);
}

function buildPlaza() {
  // --- stairs ---
  const flights = [{ z: Z0, y: TOP_Y, n: N1 }, { z: Z2, y: MID_Y, n: N2 }];
  for (const f of flights) for (let i = 0; i < f.n; i++) {
    const top = f.y - (i + 1) * RISE, za = f.z + i * STEP_RUN, zb = za + STEP_RUN, zm = (za + zb) / 2;
    // The second flight ends flush with the pavers. A plane avoids coincident faces on a zero-height box.
    const flat = top <= 1e-6;
    const tread = flat ? new THREE.PlaneGeometry(HALF_W * 2, STEP_RUN) : new THREE.BoxGeometry(HALF_W * 2, top, STEP_RUN);
    addStatic(xf(tread, 0, flat ? 0 : top / 2, zm, flat ? -Math.PI / 2 : 0), MAT.conc, { uv: 0.5 });
    addStatic(xf(new THREE.BoxGeometry(HALF_W * 2 - 0.04, 0.008, 0.05), 0, top + 0.004, zb - 0.03), MAT.paint, { cast: false });
    staticBox(0, top / 2, zm, HALF_W, top / 2, STEP_RUN / 2, SURF.step);
    addStatic(xf(new THREE.PlaneGeometry(HALF_W * 2, 0.07), 0, top + 0.002, za + 0.035, -Math.PI / 2), MAT.aoStrip, { cast: false, receive: false });
  }
  addStatic(xf(new THREE.BoxGeometry(HALF_W * 2, MID_Y, LAND), 0, MID_Y / 2, (Z1 + Z2) / 2), MAT.conc, { uv: 0.5 });
  addStatic(xf(new THREE.BoxGeometry(HALF_W * 2 - 0.04, 0.008, 0.05), 0, MID_Y + 0.004, Z2 - 0.03), MAT.paint, { cast: false });
  staticBox(0, MID_Y / 2, (Z1 + Z2) / 2, HALF_W, MID_Y / 2, LAND / 2, SURF.step);

  // --- upper terrace (platform) ---
  // Sink the visual base below the pavers and grass. The deck collision and the painted cues stay at course height.
  const deckBase = TOP_Y - 0.025;
  addStatic(xf(new THREE.BoxGeometry(80, deckBase, 34), 0, deckBase / 2, Z0 - 17), MAT.conc, { uv: 0.5 });
  staticBox(0, TOP_Y / 2, Z0 - 17, 40, TOP_Y / 2, 17, SURF.deck);
  addStatic(xf(new THREE.PlaneGeometry(36, 18), 0, TOP_Y + 0.003, Z0 - 9, -Math.PI / 2), MAT.pavers, { cast: false, uv: 0.5 });
  for (const s of [-1, 1]) addStatic(xf(new THREE.PlaneGeometry(22, 34), s * 29, TOP_Y + 0.003, Z0 - 17, -Math.PI / 2), MAT.grass, { cast: false, uv: 0.33 });
  // curb around the paved deck
  for (const s of [-1, 1]) addStatic(xf(propBox(0.25, 0.12, 18), s * 18, TOP_Y + 0.06, Z0 - 9), MAT.concWarm, { uv: 0.5 });

  // --- grass banks beside the stairs ---
  for (const s of [-1, 1]) {
    const xa = s * (HALF_W + 0.45), xb = s * 40;
    const g = new THREE.PlaneGeometry(1, 1, 40, 24);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5;
      const x = lerp(xa, xb, u), z = lerp(Z0, ZE, v);
      const bumpy = Math.sin(x * 0.7) * Math.cos(z * 0.9) * 0.06 * Math.sin(Math.PI * v) * Math.min(1, Math.abs(x - xa));
      p.setXYZ(i, x, TOP_Y * (1 - v) + bumpy - 0.02, z);
    }
    g.computeVertexNormals();
    if (s > 0) { g.index.array.reverse(); g.computeVertexNormals(); }
    addStatic(g, MAT.grass, { cast: false, uv: 0.33 });
    staticHull([xa, TOP_Y, Z0, xa, 0, ZE, xa, 0, Z0, xb, TOP_Y, Z0, xb, 0, ZE, xb, 0, Z0], SURF.grass);
  }

  // --- cheek walls along the stairs ---
  const wallH = 0.5;
  const prof = [[Z0, TOP_Y + wallH], [Z1, MID_Y + wallH], [Z2, MID_Y + wallH], [Z3 + 0.3, wallH]];
  const shape = new THREE.Shape();
  shape.moveTo(Z0, 0); for (const [z, y] of prof) shape.lineTo(z, y); shape.lineTo(Z3 + 0.3, 0); shape.closePath();
  for (const s of [-1, 1]) {
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.45, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
    xf(g, s > 0 ? HALF_W + 0.45 : -HALF_W, 0, 0, 0, -Math.PI / 2, 0);
    addStatic(g, MAT.concWarm, { uv: 0.5 });
    const x0 = s > 0 ? HALF_W : -HALF_W - 0.45, x1 = x0 + 0.45;
    for (let k = 0; k < prof.length - 1; k++) {
      const [za, ya] = prof[k], [zb, yb] = prof[k + 1];
      staticHull([x0, 0, za, x0, ya, za, x0, yb, zb, x0, 0, zb, x1, 0, za, x1, ya, za, x1, yb, zb, x1, 0, zb], SURF.wall);
    }
  }

  // --- handrails (centre rail + rails on the walls) ---
  const railLine = (x, lift, zs, physics) => {
    const pts = [V3(x, TOP_Y + lift, Z0 - 0.4), V3(x, TOP_Y + lift, Z0), V3(x, MID_Y + lift, Z1), V3(x, MID_Y + lift, Z2), V3(x, lift, Z3), V3(x, lift, Z3 + 0.5)];
    for (let i = 0; i < pts.length - 1; i++) {
      const c = capsuleBetween(pts[i], pts[i + 1], 0.028);
      const geo = new THREE.CylinderGeometry(0.028, 0.028, c.len + 0.03, 14);
      geo.applyQuaternion(c.q); geo.translate(c.mid.x, c.mid.y, c.mid.z);
      addStatic(geo, MAT.steel);
      if (physics) STATIC.push({ desc: c.desc.setFriction(0.4), surf: SURF.rail });
      // lower rail
      const lo = capsuleBetween(pts[i].clone().setY(pts[i].y - lift * 0.5), pts[i + 1].clone().setY(pts[i + 1].y - lift * 0.5), 0.02);
      const g2 = new THREE.CylinderGeometry(0.02, 0.02, lo.len + 0.02, 10); g2.applyQuaternion(lo.q); g2.translate(lo.mid.x, lo.mid.y, lo.mid.z);
      addStatic(g2, MAT.steel);
    }
    for (const z of zs) {
      const yb = stairY(z) + (Math.abs(x) > HALF_W ? wallH + (TOP_Y - stairY(z) > 0 ? 0 : 0) : 0);
      const base = Math.abs(x) > HALF_W ? wallTopAt(z) : stairY(z);
      const yt = railAt(z) + lift;
      addStatic(xf(new THREE.CylinderGeometry(0.022, 0.022, yt - base, 10), x, (yt + base) / 2, z), MAT.steel);
      addStatic(xf(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 12), x, base + 0.015, z), MAT.steel);
      if (physics) staticCyl(x, (yt + base) / 2, z, (yt - base) / 2, 0.025, SURF.rail);
    }
  };
  const railAt = z => z <= Z0 ? TOP_Y : z <= Z1 ? lerp(TOP_Y, MID_Y, (z - Z0) / (Z1 - Z0)) : z <= Z2 ? MID_Y : z <= Z3 ? lerp(MID_Y, 0, (z - Z2) / (Z3 - Z2)) : 0;
  const wallTopAt = z => railAt(z) + wallH;
  const postsZ = [Z0 - 0.3, Z0 + 1.7, Z0 + 3.5, Z1 - 0.2, Z2 + 0.2, Z2 + 2.0, Z2 + 3.8, Z3 + 0.4];
  railLine(0, 0.92, postsZ, true);
  for (const s of [-1, 1]) {
    const x = s * (HALF_W + 0.22);
    const pts = [V3(x, wallTopAt(Z0) + 0.42, Z0 + 0.1), V3(x, wallTopAt(Z1) + 0.42, Z1), V3(x, wallTopAt(Z2) + 0.42, Z2), V3(x, wallTopAt(Z3) + 0.42, Z3 + 0.2)];
    for (let i = 0; i < pts.length - 1; i++) {
      const c = capsuleBetween(pts[i], pts[i + 1], 0.024);
      const geo = new THREE.CylinderGeometry(0.024, 0.024, c.len + 0.02, 12); geo.applyQuaternion(c.q); geo.translate(c.mid.x, c.mid.y, c.mid.z);
      addStatic(geo, MAT.steel); STATIC.push({ desc: c.desc.setFriction(0.4), surf: SURF.rail });
    }
    for (const z of [Z0 + 0.2, Z0 + 2.6, Z1 - 0.1, Z2 + 0.1, Z2 + 2.6, Z3]) {
      const b = wallTopAt(z), t = b + 0.42;
      addStatic(xf(new THREE.CylinderGeometry(0.02, 0.02, t - b, 8), x, (b + t) / 2, z), MAT.steel);
    }
  }

  // --- terrace edge balustrade (either side of the stair head) ---
  for (const s of [-1, 1]) {
    const xa = s * (HALF_W + 0.45), xb = s * 18, cx = (xa + xb) / 2, w = Math.abs(xb - xa);
    addStatic(xf(propBox(w, 0.05, 0.08), cx, TOP_Y + 1.0, Z0 - 0.1), MAT.steel);
    addStatic(xf(new THREE.BoxGeometry(w, 0.9, 0.02), cx, TOP_Y + 0.5, Z0 - 0.1), phys(0x9fc3d8, { roughness: 0.04, transparent: true, opacity: 0.14, envMapIntensity: 1.1 }), { cast: false });
    for (let x = Math.min(xa, xb); x <= Math.max(xa, xb) + 0.01; x += 2) addStatic(xf(new THREE.BoxGeometry(0.06, 1.0, 0.06), x, TOP_Y + 0.5, Z0 - 0.1), MAT.steel);
    staticBox(cx, TOP_Y + 0.5, Z0 - 0.1, w / 2, 0.5, 0.05, SURF.rail);
  }

  // --- lower plaza ---
  // Start at the end of the last tread. Millimetre overlap hid the painted
  // stair edge intermittently in long, grazing-angle views.
  addStatic(xf(new THREE.PlaneGeometry(44, 39.7), 0, 0.003, Z3 + 19.85, -Math.PI / 2), MAT.pavers, { cast: false, uv: 0.5 });
  // Stop the lawn at the road edges. An uninterrupted sheet of grass
  // under the asphalt won the depth test in patches as the camera moved.
  for (const [za, zb] of [[-400, 47.5], [56.5, 400]]) {
    addStatic(xf(new THREE.PlaneGeometry(800, zb - za), 0, -0.02, (za + zb) / 2, -Math.PI / 2), MAT.grass, { cast: false, uv: 0.25 });
  }
  staticBox(0, -1, 30, 120, 1, 120, SURF.ground);
  for (const s of [-1, 1]) addStatic(xf(propBox(0.3, 0.14, 40), s * 22, 0.07, Z3 + 20 - 0.3), MAT.concWarm, { uv: 0.5 });
  // planter wall at the far end of the plaza
  addStatic(xf(new RoundedBoxGeometry(14, 0.7, 1.2, 2, 0.05), 0, 0.35, 23.5), MAT.concWarm, { uv: 0.5 });
  // Soil used to end at exactly 0.7 m, sharing the whole concrete top.
  addStatic(xf(new THREE.BoxGeometry(13.7, 0.034, 0.9), 0, 0.697, 23.5), MAT.soil, { cast: false });
  staticBox(0, 0.35, 23.5, 7, 0.35, 0.6, SURF.planter);
  flowerSpots.push({ x: 0, y: 0.82, z: 23.5, w: 13, d: 0.8, n: 160 });
  for (let i = 0; i < 9; i++) addStatic(xf(blob(rand(0.3, 0.45), 1, 0.2), -6 + i * 1.5, 0.85, 23.5, 0, 0, 0, 1, 0.75, 1), MAT.hedge);

  // --- civic center building ---
  const BZ = -24, civic = civicArt();
  addStatic(xf(new THREE.BoxGeometry(32, 9, 6), 0, TOP_Y + 4.5, BZ - 3), MAT.brick, { uv: 1 });
  // The stone skirting ends at the jambs. It used to seal off the doors to waist height.
  for (const s of [-1, 1]) addStatic(xf(propBox(13.9, 0.9, 6.4), 9.25 * s, TOP_Y + 0.45, BZ - 3), MAT.concWarm, { uv: 0.5 });
  addStatic(xf(propBox(32.4, 0.45, 6.4), 0, TOP_Y + 4.7, BZ - 3), MAT.concWarm, { uv: 0.5 });
  addStatic(xf(propBox(33, 0.6, 7), 0, TOP_Y + 9.2, BZ - 3), MAT.concWarm, { uv: 0.5 });
  addStatic(xf(new THREE.BoxGeometry(32.2, 0.2, 6.2), 0, TOP_Y + 9.6, BZ - 3), MAT.concWarm, { uv: 0.5 });
  staticBox(0, TOP_Y + 5, BZ - 3, 16.2, 5, 3.2, SURF.building);
  for (const row of [2.6, 6.9]) for (let x = -13.5; x <= 13.6; x += 3) {
    if (row < 4 && Math.abs(x) < 3) continue;
    const bay = pick([0, 1, 2, 3, 2, 0]);  // keep one layout pick per bay
    civic(x, TOP_Y + row, BZ + 0.07, 1.8, 2.3, [bay * 256, 432, 256, 300]);
    addStatic(xf(propBox(2.1, 0.12, 0.3), x, TOP_Y + row - 1.22, BZ + 0.12), MAT.concWarm, { uv: 0.5 });
    addStatic(xf(propBox(2.1, 0.2, 0.18), x, TOP_Y + row + 1.25, BZ + 0.06), MAT.concWarm, { uv: 0.5 });
    addStatic(xf(new THREE.BoxGeometry(0.05, 2.3, 0.05), x, TOP_Y + row, BZ + 0.09), MAT.darkMetal);
    addStatic(xf(new THREE.BoxGeometry(1.8, 0.05, 0.05), x, TOP_Y + row + 0.3, BZ + 0.09), MAT.darkMetal);
  }
  civic(0, TOP_Y + 1.55, BZ + 0.07, 4.6, 3.1, [0, 0, 640, 432]);
  const trim = (x, y, z, w, h, d, material = MAT.darkMetal) =>
    addStatic(xf(new THREE.BoxGeometry(w, h, d), x, TOP_Y + y, BZ + z), material);
  for (const x of [-2.3, -1.15, 0, 1.15, 2.3]) {
    trim(x, 1.17, 0.1, 0.08, 2.34, 0.12);
    if (Math.abs(x) === 1.15) for (const s of [-1, 1]) trim(x + s * 0.14, 1.05, 0.22, 0.04, 0.55, 0.09, MAT.steel);
  }
  trim(0, 2.34, 0.1, 4.66, 0.07, 0.12); trim(0, 3.1, 0.1, 4.66, 0.1, 0.12);
  addStatic(xf(new RoundedBoxGeometry(7, 0.28, 3.2, 2, 0.06), 0, TOP_Y + 3.45, BZ + 1.5), MAT.concWarm, { uv: 0.5 });
  trim(0, 3.45, 3.1, 7.02, 0.14, 0.06);
  trim(0, 3.39, 3.133, 6.98, 0.04, 0.014, MAT.paint);
  for (const x of [-3.1, 3.1]) {
    addStatic(xf(new THREE.CylinderGeometry(0.16, 0.18, 3.35, 18), x, TOP_Y + 1.68, BZ + 2.7), MAT.concWarm, { uv: 0.5 });
    staticCyl(x, TOP_Y + 1.68, BZ + 2.7, 1.68, 0.18, SURF.building);
    for (const [h, r, d, m] of [[0.18, 0.26, 0.36, MAT.darkMetal], [0.38, 0.25, 0.06, MAT.paint],
      [3.07, 0.22, 0.05, MAT.paint], [3.22, 0.25, 0.24, MAT.darkMetal]])
      addStatic(xf(new THREE.CylinderGeometry(r, r, d, 12), x, TOP_Y + h, BZ + 2.7), m);
    addStatic(xf(new THREE.BoxGeometry(1.5, .04, .22), x * .55, TOP_Y + 3.3, BZ + 2.5), MAT.lampGlass, { cast: false });
    for (const off of [0, 6]) {
      const px = x + Math.sign(x) * off;
      civic(px, TOP_Y + 2.56, BZ + 0.32, 1.24, 2.98, [x < 0 ? 640 : 832, 0, 192, 432]);
      for (const h of [1.05, 4.07]) trim(px, h, .25, 1.38, .08, .19, MAT.steel);
    }
  }
  trim(0, 4.7, 0.25, 5.97, 0.82, 0.16);
  addStatic(xf(new THREE.PlaneGeometry(5.8, .71), 0, TOP_Y + 4.7, BZ + 0.34), MAT.bronze, { cast: false });
  // flagpoles with waving flags
  const finial = std(0xd9b04a, 0.3, 1);
  for (const x of [-7.5, 7.5]) {
    addStatic(xf(new THREE.CylinderGeometry(0.045, 0.07, 9, 10), x, TOP_Y + 4.5, BZ + 3.5), MAT.steel);
    addStatic(xf(new THREE.SphereGeometry(0.1, 12, 8), x, TOP_Y + 9.05, BZ + 3.5), finial);
    staticCyl(x, TOP_Y + 4.5, BZ + 3.5, 4.5, 0.07, SURF.rail);
    const fg = new THREE.PlaneGeometry(1.9, 1.15, 18, 8); fg.translate(0.95, 0, 0);
    const fm = new THREE.Mesh(fg, std(0xffffff, 0.85, 0, { map: TX.flag, side: THREE.DoubleSide }));
    fm.position.set(x + 0.05, TOP_Y + 8.3, BZ + 3.5); fm.castShadow = true; courseGroup.add(fm);
    const phase = { value: rand(0, 6) };
    fm.material.onBeforeCompile = shader => waveFlag(shader, phase);
    fm.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    fm.customDepthMaterial.onBeforeCompile = fm.material.onBeforeCompile;
  }

  // --- rooftop plant ---
  for (const [x, w, d, h] of [[-9, 3, 2, 1.4], [-4.5, 1.6, 1.6, 1.0], [6, 4, 2.4, 1.8], [11, 1.4, 1.4, 0.9]]) {
    addStatic(xf(propBox(w, h, d), x, TOP_Y + 9.7 + h / 2, BZ - 3.4), MAT.steel);
    addStatic(xf(new THREE.CylinderGeometry(w * 0.22, w * 0.22, 0.12, 16), x, TOP_Y + 9.7 + h + 0.06, BZ - 3.4), MAT.darkMetal);
  }
  // --- skate stoppers on the centre rail ---
  for (let z = Z0 + 0.4; z < Z3 - 0.2; z += 0.9) {
    if (z > Z1 - 0.1 && z < Z2 + 0.1) continue;
    addStatic(xf(new RoundedBoxGeometry(0.07, 0.05, 0.09, 2, 0.015), 0, railAt(z) + 0.92 + 0.04, z, z < Z1 ? Math.atan2(RISE, STEP_RUN) : Math.atan2(RISE, STEP_RUN)), MAT.darkMetal);
  }
  // --- "no skateboarding" sign at the stair head ---
  { const sx = -HALF_W - 1.4, sz = Z0 - 1.0;
    addStatic(xf(new THREE.CylinderGeometry(0.035, 0.035, 2.3, 10), sx, TOP_Y + 1.15, sz), MAT.steel);
    addStatic(xf(new THREE.BoxGeometry(0.56, 0.7, 0.02), sx, TOP_Y + 2.0, sz - 0.03, 0, Math.PI, 0), MAT.noSkate);
    addStatic(xf(new THREE.BoxGeometry(0.58, 0.72, 0.015), sx, TOP_Y + 2.0, sz - 0.012), MAT.steel);
    staticCyl(sx, TOP_Y + 1.15, sz, 1.15, 0.04, SURF.rail); }
  // --- ground decals: storm drains + weathering stains ---
  for (const [x, y, z] of [[2.2, 0.006, 15.5], [-6.5, 0.006, 19.5], [1.8, TOP_Y + 0.008, -12.5]]) addStatic(xf(new THREE.CircleGeometry(0.42, 28), x, y, z, -Math.PI / 2), MAT.manhole, { cast: false });
  for (let i = 0; i < 14; i++) {
    const onTop = i < 5, x = rand(-9, 9), z = onTop ? rand(-18, -8) : rand(8, 22), sz = rand(0.8, 2.2);
    addStatic(xf(new THREE.PlaneGeometry(sz, sz), x, (onTop ? TOP_Y : 0) + 0.009, z, -Math.PI / 2, 0, rand(0, 6)), MAT.stain, { cast: false });
  }
  for (let i = 0; i < 4; i++) addStatic(xf(new THREE.PlaneGeometry(rand(0.5, 1.2), rand(0.5, 1.2)), rand(-2.6, 2.6), MID_Y + 0.006, rand(Z1 + 0.4, Z2 - 0.4), -Math.PI / 2, 0, rand(0, 6)), MAT.stain, { cast: false });
  // --- street + tree line beyond the plaza ---
  addStatic(xf(new THREE.PlaneGeometry(800, 9), 0, -0.02, 52, -Math.PI / 2), MAT.asphalt, { cast: false });
  for (const zc of [47.4, 56.6]) addStatic(xf(propBox(600, 0.14, 0.3), 0, 0.05, zc), MAT.concWarm, { cast: false, uv: 0.5 });
  const roadPaint = std(0xf2f2ee, 0.5, 0, INK_DEPTH);
  for (let x = -150; x < 150; x += 6) addStatic(xf(new THREE.PlaneGeometry(2.6, 0.14), x, -0.008, 52, -Math.PI / 2), roadPaint, { cast: false });
  for (let x = -90; x < 90; x += rand(4, 7)) farTree(x, rand(58.5, 61), rand(1.1, 1.5));
  for (let x = -90; x < 90; x += rand(5, 9)) if (Math.abs(x) > 24) farTree(x, rand(42, 46), rand(1.0, 1.3));

  civicFair(civic);

  // --- terrace furniture ---
  for (const s of [-1, 1]) {
    planterBox(s * 6.5, TOP_Y, -10, 2.2, 1.4); planterBox(s * 11, TOP_Y, -15, 2.2, 1.4); planterBox(s * 6.5, TOP_Y, -18.5, 2.2, 1.4);
    lamp(s * 4.4, TOP_Y, -8); lamp(s * 4.4, TOP_Y, -16);
    bench(s * 9, TOP_Y, -9, s > 0 ? -Math.PI / 2 : Math.PI / 2);
    tree(s * 14, TOP_Y, -11, 1.1); tree(s * 24, TOP_Y, -14, 1.3); tree(s * 30, TOP_Y, -26, 1.4); tree(s * 21, TOP_Y, -30, 1.2);
    // trees on the grass banks and plaza
    const zb = 0.5; tree(s * 8.5, plazaGroundAt(s * 8.5, zb), zb, 1.0);
    tree(s * 13, plazaGroundAt(s * 13, -3), -3, 1.2);
    tree(s * 11, 0, 13.5, 1.15); tree(s * 15, 0, 22, 1.3); tree(s * 26, 0, 10, 1.4); tree(s * 30, 0, 26, 1.5);
    lamp(s * 5.2, 0, 9); lamp(s * 5.2, 0, 18.5);
  }
  tree(-4.8, 0.7, 23.5, 0.8); tree(4.8, 0.7, 23.5, 0.8);
  bench(3.4, 0, 16.5, -0.25);
  // fixed street furniture
  const hydrant = new THREE.LatheGeometry([[0, 0], [0.16, 0], [0.16, 0.06], [0.12, 0.08], [0.12, 0.5], [0.15, 0.52], [0.15, 0.58], [0.1, 0.62], [0.1, 0.7], [0.03, 0.74], [0, 0.74]].map(p => new THREE.Vector2(p[0], p[1])), 20);
  addStatic(xf(hydrant, -3.6, 0, 10.6), MAT.red);
  addStatic(xf(new THREE.CylinderGeometry(0.05, 0.05, 0.36, 10), -3.6, 0.42, 10.6, 0, 0, Math.PI / 2), MAT.red);
  staticCyl(-3.6, 0.37, 10.6, 0.37, 0.15, SURF.hydrant);
  const reflector = std(0xf2f2f2, 0.3, 0, { emissive: 0x555555 });
  for (let x = -3; x <= 3.01; x += 1.5) {
    addStatic(xf(new THREE.CylinderGeometry(0.13, 0.15, 0.85, 16), x, 0.425, 19.8), MAT.concWarm, { uv: 0.5 });
    addStatic(xf(new THREE.CylinderGeometry(0.135, 0.135, 0.06, 16), x, 0.7, 19.8), reflector, { cast: false });
    staticCyl(x, 0.425, 19.8, 0.425, 0.15, SURF.bollard);
  }

  // --- distant city, hills, clouds ---
  const CITY = [MAT.cityA, MAT.cityB, MAT.cityC, MAT.cityD];
  for (let i = 0; i < 90; i++) {
    // half the buildings cluster as a skyline behind the civic building (down-stairs view), the rest ring the horizon
    const behind = i < 45, a = behind ? Math.PI / 2 + rand(-0.6, 0.6) : rand(0, Math.PI * 2);
    const r = behind ? rand(230, 320) : rand(220, 300), w = rand(10, 22), d = rand(10, 22);
    const h = behind ? rand(22, 70) * (1 - Math.abs(a - Math.PI / 2) * 0.6) : rand(12, 40);
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * w / 12, uv.getY(k) * h / 12);
    const ry = rand(0, 3), mat = pick(CITY);
    addStatic(xf(geo, Math.cos(a) * r, h / 2 - 1, Math.sin(a) * r, 0, ry), mat, { cast: false, receive: false });
    if (h > 45 && Math.random() < 0.6) { // setback crown
      const g2 = new THREE.BoxGeometry(w * 0.6, h * 0.25, d * 0.6); const uv2 = g2.attributes.uv; for (let k = 0; k < uv2.count; k++) uv2.setXY(k, uv2.getX(k) * w * 0.05, uv2.getY(k) * h * 0.02);
      addStatic(xf(g2, Math.cos(a) * r, h - 1 + h * 0.125, Math.sin(a) * r, 0, ry), mat, { cast: false, receive: false });
    }
  }
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + rand(-.2, .2), r = rand(260, 320); addStatic(xf(new THREE.SphereGeometry(rand(60, 110), 24, 12), Math.cos(a) * r, -30, Math.sin(a) * r, 0, 0, 0, 1, rand(0.5, 0.8), 1), MAT.hill, { cast: false, receive: false }); }
  flowers();
}

// ---------- dynamic props ----------
function propMesh(build) { const g = new THREE.Group(); build(g); g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); courseGroup.add(g); return g; }
function lathe(pts, seg = 24) { return new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg); }
function addProp(mesh, pos, rotY, colliders, surf, kinematic = null) { PROPS.push({ mesh, pos, rotY, colliders, surf, kinematic }); Look.contact.add(mesh, null, 'prop', { course: activeCourse.id }); }
function buildPlazaProps() {
  const canMat = std(0x2f6044, 0.5, 0.45), lidMat = std(0x24493a, 0.45, 0.5);
  for (const [x, z] of [[-1.7, 9.4], [1.5, 11.8]]) {
    let looseLid;
    const m = propMesh(g => {
      const body = new THREE.Mesh(lathe([[0, -0.45], [0.27, -0.45], [0.29, -0.4], [0.29, -0.3], [0.3, -0.28], [0.3, 0.1], [0.31, 0.12], [0.31, 0.38], [0.3, 0.4], [0, 0.4]]), canMat); g.add(body);
      for (const y of [-0.3, 0.1, 0.38]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.012, 6, 32), lidMat); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); }
      const lid = new THREE.Mesh(lathe([[0, 0.4], [0.32, 0.4], [0.32, 0.43], [0.2, 0.5], [0.06, 0.53], [0, 0.53]]), lidMat); g.add(lid); looseLid = lid;
      const bag = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.03, 6, 24), std(0x111111, 0.35)); bag.rotation.x = Math.PI / 2; bag.position.y = 0.41; g.add(bag);
    });
    addProp(m, V3(x, 0.45, z), layoutRange(0, 6), [{ d: () => RAPIER.ColliderDesc.cylinder(0.47, 0.3), m: 14 }], SURF.can);
    looseLid.name = 'bin-lid';
    PROPS.at(-1).spill = { kind:'bin', mesh:looseLid, threshold:24, w:.64, h:.94, d:.64, color:0x24493a };
  }
  const coneMat = std(0xff6512, 0.55), band = std(0xf4f4f4, 0.3, 0, { emissive: 0x666666 });
  for (const x of [-2.9, -1.7, -0.5, 0.7]) {
    const m = propMesh(g => {
      g.add(new THREE.Mesh(lathe([[0, -0.25], [0.16, -0.25], [0.035, 0.27], [0, 0.27]]), coneMat));
      for (const [y, r] of [[-0.06, 0.112], [0.08, 0.075]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.02, r + 0.002, 0.07, 24, 1, true), band); b.position.y = y; g.add(b); }
      const base = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.035, 0.36, 2, 0.01), std(0x1d1d1d, 0.7)); base.position.y = -0.255; g.add(base);
    });
    addProp(m, V3(x, 0.275, 13.3 + layoutRange(-0.2, 0.2)), layoutRange(0, 6), [{ d: () => RAPIER.ColliderDesc.cone(0.26, 0.16), m: 1.0 }, { d: () => RAPIER.ColliderDesc.cuboid(0.18, 0.018, 0.18).setTranslation(0, -0.255, 0), m: 0.5 }], SURF.cone);
  }
  const boxMat = std(0xffffff, 0.9, 0, { map: TX.cardboard });
  const stack = [[-0.3, 0.2], [0.25, 0.2], [0.8, 0.2], [-0.02, 0.6], [0.52, 0.6], [0.25, 1.0]];
  for (const [x, y] of stack) {
    const m = propMesh(g => g.add(new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.4, 0.42, 2, 0.02), boxMat)));
    addProp(m, V3(x - 0.3, y + 0.001, 15.8), layoutRange(-0.12, 0.12), [{ d: () => RAPIER.ColliderDesc.roundCuboid(0.23, 0.18, 0.19, 0.02), m: 2.2 }], SURF.box);
    PROPS.at(-1).fragile = { kind: 'carton', w: 0.5, h: 0.4, d: 0.42 };
  }
}

// ---------- Freight Yard ----------
const DOCK_WIDTH = 17, DOCK_BACK = -26;

function buildDock() {
  const gray = std(0x718382, 0.88, 0, { map: TX.concrete });
  const road = std(0x717f8e, 0.97, 0, { map: TX.concrete, bumpMap: TX.concreteBump, bumpScale: 0.27 });
  const trim = std(0xd95e30, 0.66, 0.12);
  const art = yardGraphics();
  const marine = std(0x207887, 0.62, 0.18);
  const shadow = std(0x29363c, 0.86);
  const mutedYellow = std(0xffb92f, 0.77, 0, { emissive: 0xdb7c10, emissiveIntensity: 0.16 });
  const chrome = std(0x88958f, 0.47, 0.45);
  const fenceMat = std(0x858f8e, 0.61, 0.3);
  const concrete = std(0xaebcc8, 0.9, 0, { map: TX.concrete });
  const box = (x, y, z, w, h, d, mat, options) => addStatic(xf(propBox(w, h, d), x, y, z), mat, options);
  const paint = (x, y, z, w, d, mat, angle = 0) => addStatic(xf(new THREE.PlaneGeometry(w, d), x, y, z, -Math.PI / 2, 0, angle), mat, { cast: false });

  // Elevated staging area and a clear drop into the three marked truck lanes.
  const length = Z0 - DOCK_BACK, mid = DOCK_BACK + length / 2;
  box(0, TOP_Y / 2, mid, DOCK_WIDTH, TOP_Y, length, concrete, { uv: 0.42 });
  staticBox(0, TOP_Y / 2, mid, DOCK_WIDTH / 2, TOP_Y / 2, length / 2, SURF.dock);
  box(0, TOP_Y - 0.12, Z0 - 0.035, DOCK_WIDTH, 0.22, 0.075, shadow);
  paint(0, TOP_Y + 0.007, Z0 - 0.14, DOCK_WIDTH - 0.1, 0.26, mutedYellow);
  // The black/yellow pad corresponds to the start of the manual huck window.
  const stripe = std(0xffb92f, 0.77, 0, { emissive: 0xdb7c10, emissiveIntensity: 0.16,
    polygonOffset: true, polygonOffsetFactor: -0.35, polygonOffsetUnits: -6 });
  for (let x = -7.9; x < 8.2; x += 0.55) paint(x, TOP_Y + 0.012, activeCourse.lip - activeCourse.huckBack + 0.19, 0.28, 0.49, stripe, -0.55);
  // Keep the white approach tape below the yellow bail chevrons at crossings.
  const tape = std(0xf2f2ee, 0.5, 0, INK_DEPTH);
  for (const x of [-7.6, -2.4, 2.4, 7.6]) {
    paint(x, TOP_Y + 0.005, -13.44, 0.075, 8.72, tape);
    paint(x, TOP_Y + 0.006, -8.95, 0.4, 0.18, tape);
  }
  // Mark the cargo lanes here and below the lip. High contrast gives a clean sightline at dusk.
  for (const [i, x] of [-4.95, 0, 4.95].entries()) {
    art.plate(art.lanes[i], x, TOP_Y + 0.014, -10.53, 3.33, 0.91, 0, true);
    art.plate(art.lanes[i], x, 0.017, 3.38, 3.55, 1.0, 0, true);
    for (const d of [-1, 1]) {
      paint(x + d * 0.34, 0.013, 4.6, 0.76, 0.18, mutedYellow, d * 0.49);
      paint(x + d * 0.34, 0.013, 5.25, 0.76, 0.18, mutedYellow, d * 0.49);
    }
  }
  for (const x of [-8.35, 8.35]) {
    box(x, TOP_Y + 0.22, -15.4, 0.25, 0.42, 17.5, mutedYellow);
    staticBox(x, TOP_Y + 0.22, -15.4, 0.125, 0.21, 8.75, SURF.rail);
  }
  for (const x of [-6.1, -2.8, 2.8, 6.1]) {
    box(x, TOP_Y - 0.68, Z0 + 0.05, 0.31, 0.8, 0.15, shadow);
    box(x, TOP_Y - 0.68, Z0 + 0.13, 0.09, 0.65, 0.07, chrome);
  }

  // Asphalt and route paint distinguish the landing area from the approach deck.
  addStatic(xf(new THREE.PlaneGeometry(210, 170), 0, 0, 15, -Math.PI / 2), road, { cast: false, uv: 0.28 });
  staticBox(0, -1, 25, 125, 1, 120, SURF.asphalt);
  for (const x of [-8.8, -2.5, 2.5, 8.8]) {
    for (let z = 0; z < 28; z += 3.4) paint(x, 0.005, z, 0.10, 1.85, stripe);
  }
  for (let i = 0; i < 22; i++) {
    const x = rand(-13, 13), z = rand(-3, 25);
    paint(x, 0.006, z, rand(0.35, 1.5), rand(1.1, 2.8), MAT.stain, rand(0, 6));
  }
  for (const x of [-10, 10]) {
    for (const z of [2, 17, 29]) {
      box(x, 3.2, z, 0.13, 6.4, 0.13, shadow);
      box(x - Math.sign(x) * 0.5, 6.25, z, 1.15, 0.16, 0.23, shadow);
      box(x - Math.sign(x) * 0.8, 6.14, z, 0.43, 0.055, 0.22, MAT.lampGlass);
    }
  }

  // Corrugated warehouse with loading shutters and a large hand-painted fascia.
  box(0, TOP_Y + 4.45, -31.3, 36, 8.9, 10.8, marine);
  box(0, TOP_Y + 8.95, -31.3, 36.6, 0.38, 11.4, shadow);
  box(0, TOP_Y + 5.8, -25.76, 36.15, 0.24, 0.32, trim);
  box(0, TOP_Y + 3.95, -25.72, 35.6, 0.23, 0.40, shadow);
  staticBox(0, TOP_Y + 4.45, -31.3, 18, 4.45, 5.4, SURF.building);
  for (let x = -17.8; x <= 17.8; x += 0.46) box(x, TOP_Y + 7.23, -25.85, 0.065, 2.68, 0.15, chrome);
  for (const [i, x] of [-12.2, -6.1, 0, 6.1, 12.2].entries()) {
    box(x, TOP_Y + 1.85, -25.72, 3.92, 3.7, 0.36, shadow);
    box(x, TOP_Y + 1.72, -25.51, 3.58, 3.4, 0.09, gray, { uv: 0.5 });
    art.plate([i === 4 ? 0 : i * 256, ...art.dock.slice(1)], x, TOP_Y + 1.72, -25.44, 3.58, 3.4);
    box(x, TOP_Y + 3.64, -25.31, 2.8, 0.1, 0.25, MAT.lampGlass, { cast: false });
    for (const d of [-2.02, 2.02]) box(x + d, TOP_Y + 1.85, -25.47, 0.14, 3.7, 0.21, mutedYellow);
    for (const d of [-2.23, 2.23]) {
      box(x + d, TOP_Y + 0.46, -25.0, 0.145, 0.92, 0.15, mutedYellow);
    }
  }
  art.plate(art.mast, 0, TOP_Y + 4.85, -25.46, 8.6, 1.68);
  art.plate(art.mast, 0, 2.43, Z0 + 0.055, 8.7, 1.72);
  for (const x of [-5.4, 5.4]) {
    art.plate(art.hazard, x, 2.43, Z0 + 0.055, 1.88, 1.12);
    box(x, 0.49, Z0 + 0.035, 6.18, 0.74, 0.12, marine);
  }
  yardTerminal(art, { chrome, shadow, marine, mutedYellow });

  // A container stack frames each lane. Their height stays out of the main crash camera.
  const containerColors = [trim, marine, gray, mutedYellow];
  function container(x, y, z, w, d, mat, solid) {
    const h = 2.5, index = containerColors.indexOf(mat);
    box(x, y + h / 2, z, w, h, d, mat);
    for (const s of [-1, 1]) {
      for (const l of [-1, 1]) box(x + s * w / 2, y + h / 2 + l * 1.13, z, 0.15, 0.12, d + 0.12, shadow);
      art.plate(art.sides[index], x + s * (w / 2 + 0.025), y + h / 2, z, d - 0.16, h - 0.33, s * Math.PI / 2);
      for (const corner of [-1, 1]) box(x + s * w / 2, y + h / 2, z + corner * d / 2, 0.18, h + 0.04, 0.20, shadow);
    }
    art.plate(art.doors[index], x, y + h / 2, z - d / 2 - 0.025, w - 0.16, h - 0.08, Math.PI);
    for (const p of [-0.82, -0.12, 0.12, 0.82]) box(x + p * w / 2, y + h / 2, z - d / 2 - 0.067, 0.048, h * 0.91, 0.063, chrome);
    if (solid) staticBox(x, y + h / 2, z, w / 2, h / 2, d / 2, SURF.building);
  }
  for (const s of [-1, 1]) {
    for (const [i, z] of [7, 16.4, 25.8].entries()) {
      container(s * 14, 0, z, 2.7, 8.5, containerColors[(i + (s + 1)) % containerColors.length], true);
      if (i !== 1) container(s * 14.2, 2.54, z + 0.3, 2.7, 8.5, containerColors[(i + 1) % containerColors.length], false);
    }
  }
  for (const x of [-9.5, -3.3, 3.3, 9.5]) {
    container(x, 0, 39, 3.5, 8.6, x < 0 ? trim : marine, true);
    container(x + 0.15, 2.54, 39.3, 3.5, 8.6, x < 0 ? gray : mutedYellow, false);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const z = -4 + i * 7.8;
      box(s * 19, 1.05, z, 0.12, 2.1, 0.12, fenceMat);
      box(s * 19, 1.97, z + 3.9, 0.08, 0.08, 7.8, fenceMat);
      box(s * 19, 0.12, z + 3.9, 0.08, 0.06, 7.8, fenceMat);
    }
  }
  for (const [x, z, w, h, d] of [[-28, 50, 18, 7, 12], [27, 55, 26, 10, 13], [0, 67, 56, 9, 15], [42, 7, 17, 8, 27], [-44, 8, 21, 10, 28]]) {
    box(x, h / 2, z, w, h, d, gray, { uv: 0.25, cast: false });
    box(x, h + 0.12, z, w + 0.4, 0.24, d + 0.4, shadow, { cast: false });
    for (let p = -w / 2 + 3; p < w / 2 - 1; p += 5) box(x + p, h * 0.74, z - d / 2 - 0.03, 3.1, 1.15, 0.1, MAT.window, { cast: false });
  }
  for (const [x, z, h, r] of [[-9, 63, 19, 0.6], [-15, 67, 15, 0.63], [21, 69, 20, 1.05], [26, 68, 22, 0.77]]) {
    box(x, h + 0.24, z, 0.27, 0.48, 0.27, art.pane, { cast: false });
    addStatic(xf(new THREE.CylinderGeometry(r * 0.84, r, h, 12), x, h / 2, z), shadow, { cast: false });
    addStatic(xf(new THREE.CylinderGeometry(r, r, 1.2, 12), x, h - 1.5, z), trim, { cast: false });
  }

  // Three crash lines: timber on one side, loose cartons in the middle, and steel on the other.
  for (const [x, z, layers] of [[-4.7, 8.8, 3], [-5.05, 12.1, 6], [-7.15, 15.1, 5], [-7.9, 21.1, 8]]) {
    const height = layers * 0.185;
    for (let y = 0; y < layers; y++) {
      const py = y * 0.185;
      for (const d of [-0.4, 0, 0.4]) box(x, py + 0.061, z + d, 1.56, 0.119, 0.16, MAT.wood, { uv: 0.7 });
      for (const d of [-0.57, -0.29, 0, 0.29, 0.57]) box(x + d, py + 0.151, z, 0.20, 0.059, 1.18, MAT.wood, { uv: 0.7 });
    }
    for (const edge of [-0.42, 0.42]) box(x, height / 2, z + edge, 1.59, height - 0.015, 0.033, shadow);
    staticBox(x, height / 2, z, 0.78, height / 2, 0.59, SURF.pallet);
  }
  for (const [x, z, width] of [[5.1, 14.0, 2.55], [7.8, 21.3, 3.0], [-9.1, 27, 2.8], [0, 27.5, 4.4]]) {
    const h = 0.84;
    addStatic(xf(new RoundedBoxGeometry(width, 0.27, 0.76, 2, 0.06), x, 0.135, z), concrete, { uv: 0.5 });
    addStatic(xf(new RoundedBoxGeometry(width - 0.10, 0.62, 0.28, 2, 0.08), x, 0.52, z), concrete, { uv: 0.5 });
    box(x, 0.72, z - 0.145, width - 0.22, 0.12, 0.015, mutedYellow);
    staticHull([-width / 2 + x, 0, z - 0.36, -width / 2 + x, 0, z + 0.36, -width / 2 + x, h, z - 0.12, -width / 2 + x, h, z + 0.12,
      width / 2 + x, 0, z - 0.36, width / 2 + x, 0, z + 0.36, width / 2 + x, h, z - 0.12, width / 2 + x, h, z + 0.12], SURF.barrier);
  }

  const cardboard = std(0xffeac5, 0.91, 0, { map: TX.cardboard, emissiveMap: TX.cardboard, emissive: 0xffd291, emissiveIntensity: 0.17 });
  const stack = [[-0.78, 0], [0, 0], [0.78, 0], [-0.40, 1], [0.40, 1], [0, 2]];
  for (const [cx, z, scale] of [[0.15, 7.1, 1], [-0.7, 16.6, 1.15], [1.3, 22.9, 1.2]]) for (const [x, layer] of stack) {
    const w = 0.71 * scale, h = 0.52 * scale, d = 0.65 * scale;
    const m = propMesh(g => g.add(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.024), cardboard)));
    addProp(m, V3(cx + x * scale, h * (layer + 0.5) + 0.005, z), layoutRange(-0.055, 0.055), [{ d: () => RAPIER.ColliderDesc.roundCuboid(w / 2 - 0.024, h / 2 - 0.024, d / 2 - 0.024, 0.024), m: 4.8 }], SURF.box);
    PROPS.at(-1).fragile = { kind: 'carton', w, h, d };
  }
  const drum = yardDrum();
  for (const [x, z] of [[2.9, 8.6], [3.9, 9.5], [5.1, 11.8], [4.0, 17.2], [6.3, 18.6], [7.5, 20.1]]) {
    const mesh = propMesh(g => g.add(drum.clone()));
    addProp(mesh, V3(x, 0.475, z), 0, [{ d: () => RAPIER.ColliderDesc.cylinder(0.465, 0.36), m: 27 }], SURF.drums);
  }
}

const COURSES = {
  plaza: {
    id: 'plaza', name: 'Civic Center Steps', start: V3(-1.25, TOP_Y, -17),
    lip: Z0, lipName: 'top step', huckBack: 2.9, huckForward: 0.25, previewTarget: V3(0, 3.2, -3),
    bed: 'amb_plaza',   // background loop: far traffic, pigeons, footsteps on stone
    build() { buildPlaza(); buildPlazaProps(); }, groundAt: plazaGroundAt,
  },
  'loading-dock': {
    id: 'loading-dock', name: 'Freight Yard', start: V3(0, TOP_Y, -17),
    lip: Z0, lipName: 'dock edge', huckBack: 3.3, huckForward: 0.5, previewTarget: V3(0, 3.1, -5),
    bed: 'amb_yard',   // an idling truck and a forklift beeping somewhere behind the warehouse
    build: buildDock, groundAt: (x, z) => Math.abs(x) < DOCK_WIDTH / 2 && z >= DOCK_BACK && z < Z0 ? TOP_Y : 0,
  },
  skatepark: {
    id: 'skatepark', name: 'Drainpipe Skatepark', start: V3(0, 3.65, -18),
    lip: -6, lipName: 'roll-in lip', huckBack: 3.2, huckForward: 0.45, huckWidth: 13, previewTarget: V3(-1.5, 2.4, 1.3),
    previewYaw: 1.41, previewPitch: 0.43, previewDist: 30,
    bed: 'amb_skate',   // wheels and board pops across the park, wind, a few birds
    build: buildSkatepark, groundAt: parkGroundAt,
  },
};
const courseCache = new Map();
// The Map's insertion order is the visit order. Protect materials, textures
// and geometry shared by other sets, the rider, or a parked warm-up template.
function retireCourse(id) {
  const { group } = courseCache.get(id);
  courseCache.delete(id);
  Replay.retire(id);
  Look.contact.clear(id);
  Dressing.retire(id);
  group.dispatchEvent({ type: 'retire' });
  const unused = new Set();
  function visit(root, add) {
    root.traverse(o => {
      if (o.geometry) add(o.geometry);
      if (o.isInstancedMesh) add(o);
      for (const m of [].concat(o.material || [])) {
        add(m);
        for (const value of Object.values(m)) if (value?.isTexture) add(value);
      }
    });
  }
  visit(group, obj => unused.add(obj));
  const retain = obj => unused.delete(obj);
  visit(scene, retain);
  for (const entry of courseCache.values()) if (!entry.group.parent) visit(entry.group, retain);
  Warm.forEachTemplate(t => visit(t, retain));
  for (const obj of unused) if (!obj?.userData?.shared) obj.dispose();
  group.clear();
}
function selectCourse(id) {
  if (!Object.hasOwn(COURSES, id) || activeCourse?.id === id) return;
  if (courseGroup) { courseGroup.visible = false; scene.remove(courseGroup); }
  activeCourse = COURSES[id];
  Lighting.course(id);
  let cached = courseCache.get(id);
  if (!cached) {
    courseGroup = new THREE.Group(); courseGroup.name = id; scene.add(courseGroup);
    STATIC = []; PROPS = []; FOOT = []; flowerSpots.length = 0;
    layoutRandom = seededRandom((balanceSeed ?? rulesSeed) + ':layout:' + id);
    Look.course = id; Look.contact.clear(id); activeCourse.build(); flushStatic();
    Backdrop.build(activeCourse, FOOT); FOOT = null;
    cached = { group: courseGroup, static: STATIC, props: PROPS };
  }
  courseCache.delete(id);
  courseCache.set(id, cached);
  if (courseCache.size > 3) retireCourse(courseCache.keys().next().value);
  courseGroup = cached.group;
  if (!courseGroup.parent) scene.add(courseGroup);
  STATIC = cached.static; PROPS = cached.props;
  courseGroup.visible = true;
}
// The hills around the course count as ground too.
function groundAt(x, z) {
  const land = courseGroup?.userData.landAt?.(x, z) ?? 0;
  return land > 0 ? Math.max(land, activeCourse.groundAt(x, z)) : activeCourse.groundAt(x, z);
}
selectCourse('plaza');
