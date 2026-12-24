import { sceneryData } from './modules/scenery-data.mjs';
// ---------- Scenery: models made in Blender by tools/scenery/build.py ----------
// Trees, houses and set pieces that a stack of boxes cannot carry off. They join the course's static batches, so a
// model adds triangles and no draw calls. Looks only: whoever places one also places its collider.
const Scenery = (() => {
  const paint = std(0xffffff, .65, .06, { vertexColors: true });
  const lights = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const read = new Map();
  const place = new THREE.Matrix4(), turn = new THREE.Quaternion(), size = new THREE.Vector3(), tone = new THREE.Color(), mark = new THREE.Color(), angle = new THREE.Euler(0, 0, 0, 'YXZ');

  // [vertices, indices, base64] to plain arrays, once per model
  function parts(name) {
    if (read.has(name)) return read.get(name);
    const { size: reach, ...kinds } = sceneryData[name], out = {};
    for (const [kind, [vertices, indices, text]] of Object.entries(kinds)) {
      const view = new DataView(Uint8Array.from(atob(text), c => c.charCodeAt(0)).buffer);
      const position = new Float32Array(vertices * 3), normal = new Float32Array(vertices * 3), colour = new Float32Array(vertices * 3), tint = new Float32Array(vertices);
      const index = new Uint16Array(indices);
      let at = 0;
      for (let i = 0; i < position.length; i++, at += 2) position[i] = view.getInt16(at, true) / 32767 * reach;
      for (let i = 0; i < indices; i++, at += 2) index[i] = view.getUint16(at, true);
      for (let i = 0; i < vertices; i++) {
        for (let k = 0; k < 3; k++) normal[i * 3 + k] = view.getInt8(at++) / 127;
        tone.setRGB(view.getUint8(at++) / 255, view.getUint8(at++) / 255, view.getUint8(at++) / 255, THREE.SRGBColorSpace).toArray(colour, i * 3);
        tint[i] = view.getUint8(at++) / 255;
      }
      out[kind] = { position, normal, colour, tint, index };
    }
    read.set(name, out);
    return out;
  }
  // a fresh geometry for one part, its tintable areas in the given colour
  function geometry(part, tint) {
    const colour = part.colour.slice();
    if (tint !== undefined) {
      mark.set(tint);
      for (let i = 0; i < part.tint.length; i++) {
        const k = part.tint[i]; if (!k) continue;
        colour[i * 3] *= 1 + (mark.r - 1) * k; colour[i * 3 + 1] *= 1 + (mark.g - 1) * k; colour[i * 3 + 2] *= 1 + (mark.b - 1) * k;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(part.position.slice(), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(part.normal.slice(), 3));
    g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
    g.setIndex(new THREE.BufferAttribute(part.index, 1));
    return g;
  }
  // The hills start where the course's footprint ends, and they are solid. A leaf or a roof edge must not move them,
  // so a model counts only by the half width its caller gives it.
  function add(name, x, y, z, { yaw = 0, pitch = 0, scale = 1, tint, cast = true, reach = 0 } = {}) {
    const footprint = FOOT;
    FOOT = null;
    place.compose(_v.set(x, y, z), turn.setFromEuler(angle.set(pitch, yaw, 0)), size.setScalar(scale));
    for (const [kind, part] of Object.entries(parts(name))) {
      const lit = kind === 'lit';
      addStatic(geometry(part, tint).applyMatrix4(place), lit ? lights : kind === 'leaf' ? MAT.leaf : paint, { cast: cast && !lit, receive: !lit });
    }
    FOOT = footprint;
    if (FOOT && reach) FOOT.push([x - reach, x + reach, z - reach, z + reach]);
  }
  // both parts in one geometry, for the instanced trees on the hills
  function whole(name) {
    return mergeGeometries(Object.values(parts(name)).map(part => geometry(part).toNonIndexed()));
  }
  return { names: Object.keys(sceneryData), paint, lights, place: add, whole };
})();
