// Where an x-ray break happened the surface keeps a mark for the rest of the run: a starred crack on hard
// ground and walls, a torn divot on grass. After the slow-motion cut the player can still see the spot.
const Scars = (() => {
  const MAX = 8;
  const seeded = seed => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function crackTexture(grass) {
    const tex = makeTex(256, 256, (g, w) => {
      const c = w / 2, r = seeded(grass ? 7 : 3);
      const scuff = g.createRadialGradient(c, c, 4, c, c, c * 0.95);
      scuff.addColorStop(0, grass ? 'rgba(74,52,30,0.85)' : 'rgba(46,36,30,0.55)');
      scuff.addColorStop(0.45, grass ? 'rgba(86,64,38,0.55)' : 'rgba(60,48,40,0.25)');
      scuff.addColorStop(1, 'rgba(60,48,40,0)');
      g.fillStyle = scuff; g.fillRect(0, 0, w, w);
      if (grass) {
        // torn turf: dark clods and a few lighter dirt flecks
        for (let i = 0; i < 40; i++) {
          const a = r() * Math.PI * 2, d = r() * c * 0.7, s = 3 + r() * 9;
          g.fillStyle = r() < 0.6 ? 'rgba(52,36,20,0.8)' : 'rgba(132,104,70,0.7)';
          g.beginPath(); g.ellipse(c + Math.cos(a) * d, c + Math.sin(a) * d, s, s * 0.6, a, 0, Math.PI * 2); g.fill();
        }
        return;
      }
      g.lineCap = 'round'; g.lineJoin = 'round';
      const branch = (rnd, x, y, a, len, width, depth) => {
        g.beginPath(); g.moveTo(x, y);
        const steps = 6;
        for (let i = 1; i <= steps; i++) {
          a += (rnd() - 0.5) * 0.7;
          x += Math.cos(a) * len / steps; y += Math.sin(a) * len / steps;
          g.lineTo(x, y);
          if (depth < 2 && rnd() < 0.22) {
            g.lineWidth = width; g.stroke();
            branch(rnd, x, y, a + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.5), len * 0.45, width * 0.6, depth + 1);
            g.beginPath(); g.moveTo(x, y);
          }
        }
        g.lineWidth = width; g.stroke();
      };
      // a light chipped edge first, then the dark crack on top: both passes reseed, so they draw the same branches
      for (const [style, grow, shift] of [['rgba(236,226,206,0.55)', 1.9, 1.6], ['rgba(20,14,10,0.92)', 1, 0]]) {
        g.strokeStyle = style;
        const rnd = seeded(11), n = 7;
        g.save(); g.translate(shift, shift);
        for (let i = 0; i < n; i++) branch(rnd, c, c, i / n * Math.PI * 2 + rnd() * 0.6, c * (0.55 + rnd() * 0.35), 3.4 * grow, 0);
        g.restore();
      }
      g.fillStyle = 'rgba(18,12,8,0.9)';
      g.beginPath(); g.arc(c, c, 7, 0, Math.PI * 2); g.fill();
    });
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }
  const textures = { hard: crackTexture(false), grass: crackTexture(true) };
  const geometry = new THREE.PlaneGeometry(1, 1);
  const meshes = Array.from({ length: MAX }, () => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      map: textures.hard, transparent: true, opacity: 0, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -2,
    }));
    mesh.visible = false; mesh.renderOrder = 2; mesh.userData.life = 0; scene.add(mesh);
    return mesh;
  });
  let next = 0;
  const _n = V3(), _z = V3(0, 0, 1);
  // only the fixed world takes a mark: carts, props and the rider move, and a mark would float off them
  const fixedOnly = collider => { const body = collider.parent(); return !body || body.isFixed(); };

  function add(point, direction, surface, speed) {
    const reach = 0.9, back = 0.35;
    const origin = { x: point.x - direction.x * back, y: point.y - direction.y * back, z: point.z - direction.z * back };
    const hit = world.castRayAndGetNormal(new RAPIER.Ray(origin, { x: direction.x, y: direction.y, z: direction.z }), reach, true,
      undefined, undefined, undefined, undefined, fixedOnly);
    if (!hit) return null;
    // a decal on a thin rail is mostly hidden round the back of the tube, so rails keep no mark
    const thin = s => /rail|pool|fountain water|water jet|waterpark/i.test(s?.name ?? '');
    if (thin(surface) || thin(surfByHandle.get(hit.collider?.handle))) return null;
    const toi = hit.timeOfImpact ?? hit.toi;
    _n.set(hit.normal.x, hit.normal.y, hit.normal.z).normalize();
    const mesh = meshes[next]; next = (next + 1) % MAX;
    mesh.position.set(origin.x + direction.x * toi, origin.y + direction.y * toi, origin.z + direction.z * toi).addScaledVector(_n, 0.006);
    mesh.quaternion.setFromUnitVectors(_z, _n);
    mesh.rotateZ(Math.random() * Math.PI * 2);
    const size = clamp(0.6 + (speed - 8) * 0.04, 0.6, 1);
    mesh.scale.set(size, size, 1);
    mesh.material.map = surface?.grass ? textures.grass : textures.hard;
    mesh.material.opacity = 0; mesh.userData.life = 1; mesh.visible = true;
    return mesh;
  }
  function update(dt) {
    CrashKit.draw();
    for (const mesh of meshes) if (mesh.visible && mesh.material.opacity < 0.92) mesh.material.opacity = Math.min(0.92, mesh.material.opacity + dt * 6);
  }
  function reset() { CrashKit.reset(); for (const mesh of meshes) { mesh.visible = false; mesh.material.opacity = 0; } next = 0; }
  return { add, update, reset, meshes, get count() { return meshes.filter(m => m.visible).length; } };
})();
