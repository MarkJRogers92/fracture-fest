// ================= AMBIENT MOTION =================
// Small movement that makes a still course feel alive: the foliage sways a few centimetres (more at the top,
// phased by position so neighbours do not move as one), and 40 leaves or dust motes drift near the camera in one
// instanced draw. The sway follows the Drill's and Iron Patient's crosswind. Reduced motion stops both.
const Ambient = (() => {
  const U = { t: { value: 0 }, amp: { value: 0 } };
  const BASE = 0.04, N = 40, RANGE = 25;

  // ---- sway: a vertex patch on the leaf and hedge materials as the courses use them (their shaded copies)
  function sway(m) {
    if (m.userData.lookSway) return;
    const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey.call(m);
    m.onBeforeCompile = function (sh, renderer) {
      prev.call(this, sh, renderer);
      sh.uniforms.uSwayT = U.t; sh.uniforms.uSway = U.amp;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uSwayT;\nuniform float uSway;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
{ vec3 sw = (modelMatrix * vec4(transformed, 1.0)).xyz; float ph = sw.x * 0.31 + sw.z * 0.23;
  float k = uSway * clamp(sw.y / 3.0, 0.3, 1.0);
  transformed.x += (sin(uSwayT * 1.4 + ph) + 0.35 * sin(uSwayT * 3.1 + ph * 2.3)) * k;
  transformed.z += sin(uSwayT * 1.1 + ph * 1.3 + 1.7) * k * 0.6; }`);
    };
    m.customProgramCacheKey = () => prevKey + '|sway';
    m.userData.lookSway = true; m.needsUpdate = true;
  }
  for (const k of ['leaf', 'hedge', 'leafA', 'leafB', 'leafC']) sway(Look.shaded(MAT[k]));

  // ---- particles: falling leaves on the leafy courses, slow dust motes on the concrete ones
  const KIND = { lodge: 'snow', scrapyard: 'mote', museum: 'mote', cruise: 'mote', splash: 'mote', plaza: 'leaf', skatepark: 'leaf', carwash: 'leaf', ramp: 'leaf', 'loading-dock': 'mote', garage: 'mote', mall: 'mote', airport: 'mote', bowling: 'mote', barn: 'mote', trampoline: 'mote', furniture: 'mote' };
  const SNOW = [0xe5fcff, 0xffffff], LEAF = [0x7a9a3a, 0x9c8a34, 0xb0742e, 0x6b8f36, 0xc29a3c], MOTE = [0xf4ead2, 0xe8dcc0];
  // masks are drawn white on black: three.js reads an alpha map's green channel
  const mask = draw => { const cv = document.createElement('canvas'); cv.width = cv.height = 32; const c = cv.getContext('2d');
    c.fillStyle = '#000'; c.fillRect(0, 0, 32, 32); c.fillStyle = c.strokeStyle = '#fff'; draw(c); return new THREE.CanvasTexture(cv); };
  // a pointed, slightly lopsided leaf with a short stem; a soft round mote
  const leafMap = mask(c => { c.beginPath(); c.moveTo(2, 17); c.quadraticCurveTo(12, 3, 30, 15); c.quadraticCurveTo(14, 28, 2, 17); c.fill();
    c.lineWidth = 2; c.beginPath(); c.moveTo(0, 18); c.lineTo(5, 17); c.stroke(); });
  const moteMap = mask(c => { c.beginPath(); c.arc(16, 16, 11, 0, Math.PI * 2); c.fill(); });
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaMap: leafMap, alphaTest: 0.5 });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, N);
  mesh.name = 'ambient-particles'; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);
  const P = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, floor: 0, ph: Math.random() * 6.28, rx: 0, ry: 0, s: 1, age: 1 }));
  const NEAR = 1.2, CLEAR = 2.8, GROW = 0.5;   // replaced inside NEAR m of the lens, shrink away from CLEAR m; grow in over GROW s
  const lastCam = new THREE.Vector3(Infinity, 0, 0);
  const color = new THREE.Color(), dummy = new THREE.Object3D(), ahead = new THREE.Vector3();
  let built = null, kind = 'leaf', moving = false, clock = 0;

  // a point inside the camera's view, 3 to 18 m out; leaves that landed come back in at the top of the view
  function spawn(p, top) {
    for (let tries = 0; tries < 4; tries++) {
      ahead.set(rand(-0.95, 0.95), top && kind !== 'mote' ? rand(0.85, 1.05) : rand(-0.9, 0.95), 0.5).unproject(camera).sub(camera.position).normalize();
      const d = rand(3, 18);
      p.x = camera.position.x + ahead.x * d; p.y = camera.position.y + ahead.y * d; p.z = camera.position.z + ahead.z * d;
      p.floor = groundAt(p.x, p.z);
      if (p.y > p.floor + 0.4) break;
    }
    p.y = kind !== 'mote' ? Math.max(p.y, p.floor + 0.4) : clamp(p.y, p.floor + 0.3, p.floor + 3);
    p.age = 0;
  }

  function build(courseId) {
    built = courseId; kind = KIND[courseId] || 'leaf';
    material.emissive.setHex(kind === 'mote' ? 0x4a4030 : kind === 'snow' ? 0x7b91af : 0x000000);
    if (material.alphaMap !== (kind === 'leaf' ? leafMap : moteMap)) { material.alphaMap = kind === 'leaf' ? leafMap : moteMap; material.needsUpdate = true; }
    for (let i = 0; i < N; i++) {
      const p = P[i];
      p.s = kind === 'leaf' ? rand(0.8, 1.2) : rand(0.6, 1.1);
      p.rx = Math.random() * 6.28; p.ry = Math.random() * 6.28;
      spawn(p, false); p.age = 1;
      const list = kind === 'leaf' ? LEAF : kind === 'snow' ? SNOW : MOTE;
      mesh.setColorAt(i, color.setHex(list[i % list.length]));
    }
    mesh.instanceColor.needsUpdate = true;
    write();
  }

  function write() {
    for (let i = 0; i < N; i++) {
      const p = P[i];
      const d = Math.hypot(p.x - camera.position.x, p.y - camera.position.y, p.z - camera.position.z);
      const k = clamp((d - NEAR) / (CLEAR - NEAR), 0, 1) * Math.min(1, p.age / GROW);
      dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.rx, p.ry, 0);
      if (kind === 'leaf') dummy.scale.set(0.085 * p.s * k, 0.055 * p.s * k, 1); else dummy.scale.setScalar(0.03 * p.s * k);
      dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    lastCam.copy(camera.position);
  }

  function update(dt) {
    if (activeCourse && activeCourse.id !== built) build(activeCourse.id);
    const still = settings.motion, w = Wind.current();
    U.amp.value = still ? 0 : BASE * (1 + Math.abs(w) * 0.15);
    moving = !still;
    if (!still) { clock += dt; U.t.value = clock; }
    // held still: nothing moves, so the matrices only change when the camera does (the near-lens fade)
    if (still) { if (lastCam.distanceToSquared(camera.position) > 0.0025) write(); return; }
    for (const p of P) {
      p.age += dt;
      if (!still) {
        if (kind !== 'mote') {
          p.y -= (kind === 'snow' ? 1.15 : .45) * dt;
          p.x += (Math.sin(clock * 1.7 + p.ph) * 0.35 + w * 0.8) * dt;
          p.z += Math.cos(clock * 1.3 + p.ph) * 0.25 * dt;
          p.rx += (1.6 + Math.sin(p.ph) * 0.8) * dt; p.ry += 0.9 * dt;
        } else {
          p.y += (Math.sin(clock * 0.6 + p.ph) * 0.06 + 0.015) * dt;
          p.x += (Math.sin(clock * 0.4 + p.ph * 2) * 0.08 + w * 0.3) * dt;
          p.z += Math.cos(clock * 0.35 + p.ph) * 0.08 * dt;
          p.ry += 0.3 * dt;
        }
      }
      // landed, out of view or left behind by the camera: start again in view
      const far = Math.hypot(p.x - camera.position.x, p.y - camera.position.y, p.z - camera.position.z) > RANGE;
      ahead.set(p.x, p.y, p.z).project(camera);
      const out = ahead.z > 1 || Math.abs(ahead.x) > 1.25 || ahead.y < -1.25 || ahead.y > 1.4;
      const near = Math.hypot(p.x - camera.position.x, p.y - camera.position.y, p.z - camera.position.z) < NEAR;
      if (far || out || near || p.y < p.floor || (kind === 'mote' && p.y > p.floor + 4)) spawn(p, true);
    }
    write();
  }

  function debug() {
    let near = 0;
    for (const p of P) if (Math.hypot(p.x - camera.position.x, p.y - camera.position.y, p.z - camera.position.z) <= RANGE) near++;
    // the closest particle drawn at more than a tenth of its size, and the matrix upload count
    let closest = Infinity; const e = new THREE.Matrix4(), pos = new THREE.Vector3();
    for (let i = 0; i < N; i++) { mesh.getMatrixAt(i, e); const m = e.elements, sx = Math.hypot(m[0], m[1], m[2]), full = kind === 'leaf' ? 0.085 * P[i].s : 0.03 * P[i].s;
      if (sx > full * 0.1) closest = Math.min(closest, pos.setFromMatrixPosition(e).distanceTo(camera.position)); }
    return { sway: U.amp.value, particles: mesh.count, moving, near, kind, closest, uploads: mesh.instanceMatrix.version,
      ages: P.map(p => p.age), sample: P.slice(0, 4).flatMap(p => [p.x, p.y, p.z]) };
  }

  return { build, update, debug };
})();
