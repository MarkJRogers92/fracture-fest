// ================= OUTFITS =================
// Puts the Wardrobe on the rider: hats on the head, back props on the chest, and the x-ray film tint. Every item is a
// group on the rig (RV.head.g / RV.chest.g), so it follows the ragdoll, replays and Big Head for free. Two showpieces
// (the Golden Crown and the Rocket Pack) are Meshy models; their code-built stand-ins show until they load, and stay
// if the build left the model out. Nothing here collides, scores or protects.
import { GLTFLoader as OutfitLoader } from 'three/addons/loaders/GLTFLoader.js';

const Outfits = (() => {
  // Where each rider's head ends and back begins, in the rig's own head and chest spaces. The Meshy figures were
  // measured from their skinned meshes; the classic rider's hair (its backwards cap gives way to a hat) is built
  // in 30-rider.js. s scales a hat to the head's width.
  const FIT = {
    classic: { headTop: 0.176, back: -0.112, s: 1 },
    meshy: { headTop: 0.134, back: -0.104, s: 0.92 },
    patient: { headTop: 0.125, back: -0.15, s: 0.9 },
  };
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

  // the visor's mirror coat: an oil-slick sweep from blue through violet to gold, side to side across the brim
  function oilSlick() {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas'); c.width = 128; c.height = 8;
    const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 128, 0);
    [['#2f6bff', 0], ['#8a3dff', 0.3], ['#ff4fa3', 0.5], ['#ff9a2f', 0.7], ['#ffd84a', 1]].forEach(([col, at]) => g.addColorStop(at, col));
    x.fillStyle = g; x.fillRect(0, 0, 128, 8);
    const t = new THREE.CanvasTexture(c);
    t.repeat.set(1 / 0.56, 1); t.offset.set(0.5, 0); t.colorSpace = THREE.SRGBColorSpace;   // brim x runs -0.28..0.28 m
    return t;
  }

  // ---------- materials ----------
  const mat = {
    paper: std(0x8fc3e6, 0.92), paperBand: std(0x6fa8d0, 0.9),
    cone: std(0xff6a1a, 0.55), reflect: std(0xf4f6f2, 0.3, 0, { emissive: 0x2a2a2a }), rubber: std(0x1d1f22, 0.85),
    dummyY: std(0xf5c518, 0.45), dummyK: std(0x16181b, 0.5),
    band: std(0x23262b, 0.6),
    mirror: std(0xffffff, 0.14, 0.75, { map: oilSlick(), envMapIntensity: 1.6 }),
    gold: std(0xf2b63a, 0.28, 1), ruby: std(0xc0182e, 0.2, 0.1, { emissive: 0x3a0008 }), sapphire: std(0x2448c8, 0.2, 0.1, { emissive: 0x060c30 }),
    chrome: std(0xd6dde3, 0.18, 1), bag: std(0xdff3ff, 0.15, 0, { transparent: true, opacity: 0.72 }), fluid: std(0xf6e27a, 0.3, 0, { transparent: true, opacity: 0.8 }),
    tube: std(0xe8f4f8, 0.35, 0, { transparent: true, opacity: 0.85 }), strap: std(0x6a4a30, 0.8),
    card: std(0xffffff, 0.95, 0, { map: corrugated() }), cardEdge: std(0xa57a45, 0.95), tape: std(0xd9d0b0, 0.5),
    rocket: std(0xd8262b, 0.35, 0.1), nozzle: std(0x9aa3ab, 0.25, 1), bandage: std(0xf3efe6, 0.95), blood: std(0xa3121e, 0.7),
    gown: std(0xffffff, 0.9, 0, { side: THREE.DoubleSide, map: gownPrint() }), tie: std(0x5f8fa8, 0.8), halo: std(0xbfc6cc, 0.22, 1),
  };
  const add = (parent, geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(sx, sy, sz);
    m.castShadow = true;
    parent.add(m);
    return m;
  };

  // ---------- hats: built with the brim at y = 0, the face towards +z ----------
  // sink: how far below the head's top the brim sits, so a cap hugs the skull and a cone perches on it
  const HATS = {
    cap(g) {   // a paper bouffant scrub cap with its elastic band
      add(g, new THREE.SphereGeometry(0.17, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), mat.paper, 0, 0, -0.008, 0, 0, 0, 1.02, 0.72, 1.06);
      add(g, new THREE.TorusGeometry(0.168, 0.012, 8, 36), mat.paperBand, 0, 0.004, -0.008, Math.PI / 2, 0, 0, 1.02, 1.06, 1);
      for (let i = 0; i < 6; i++) add(g, new THREE.TorusGeometry(0.11 - i * 0.012, 0.004, 6, 24, Math.PI), mat.paperBand, 0, 0.07 + i * 0.008, -0.01, 0, (i % 2) * 0.6, 0, 1, 0.5, 1);
      return { sink: 0.075 };
    },
    cone(g) {  // a road cone, a little crooked, two reflective bands
      const c = new THREE.Group(); c.rotation.z = 0.09; c.rotation.x = -0.05; g.add(c);
      add(c, new RoundedBoxGeometry(0.25, 0.026, 0.25, 2, 0.008), mat.rubber, 0, 0.013, 0);
      add(c, new THREE.CylinderGeometry(0.018, 0.105, 0.34, 28, 1, true), mat.cone, 0, 0.196, 0);
      add(c, new THREE.CylinderGeometry(0.0602, 0.0782, 0.058, 28, 1, true), mat.reflect, 0, 0.215, 0);
      add(c, new THREE.CylinderGeometry(0.0382, 0.0502, 0.04, 28, 1, true), mat.reflect, 0, 0.29, 0);
      add(c, new THREE.CylinderGeometry(0.018, 0.018, 0.006, 16), mat.cone, 0, 0.366, 0);
      return { sink: 0.012 };
    },
    dome(g) {  // the crash test dummy's quartered dome
      for (let q = 0; q < 4; q++) add(g, new THREE.SphereGeometry(0.178, 18, 12, q * Math.PI / 2, Math.PI / 2, 0, Math.PI * 0.5), q % 2 ? mat.dummyK : mat.dummyY, 0, 0, -0.006, 0, Math.PI / 4, 0, 1.0, 0.94, 1.05);
      add(g, new THREE.TorusGeometry(0.177, 0.008, 8, 40), mat.dummyK, 0, 0.002, -0.006, Math.PI / 2, 0, 0, 1, 1.05, 1);
      add(g, new THREE.CylinderGeometry(0.032, 0.032, 0.012, 20), mat.dummyY, 0, 0.165, -0.004);
      return { sink: 0.105 };
    },
    visor(g) {  // a headband with a mirrored, oil-slick stunt visor brim
      add(g, new THREE.CylinderGeometry(0.166, 0.166, 0.036, 36, 1, true), mat.band, 0, 0.018, -0.004, 0, 0, 0, 1, 1, 1.05);
      const brim = new THREE.Shape(), a0 = Math.PI / 2 - 1.05, a1 = Math.PI / 2 + 1.05;
      brim.absarc(0, 0, 0.275, a0, a1, false); brim.absarc(0, 0, 0.162, a1, a0, true);
      const b = add(g, new THREE.ExtrudeGeometry(brim, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.003, bevelSegments: 1, curveSegments: 28 }), mat.mirror, 0, 0.004, -0.004, Math.PI / 2 + 0.12, 0, 0, 1, 1.05, 1);
      b.scale.set(1, 0.82, 1);   // the shape's y becomes depth: a little shallower than it is wide
      return { sink: 0.075 };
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
    bandage(g) {  // a wrapped head bandage with a red spot over the brow
      for (let i = 0; i < 3; i++) add(g, new THREE.TorusGeometry(0.163 - i * 0.012, 0.018, 8, 36), mat.bandage, 0, 0.02 + i * 0.028, -0.01, Math.PI / 2 + (i - 1) * 0.12, 0, (i - 1) * 0.08, 1, 1.07, 1);
      add(g, new THREE.SphereGeometry(0.022, 12, 8), mat.blood, 0.05, 0.05, 0.16, 0, 0, 0, 1, 0.8, 0.25);
      return { sink: 0.11 };
    },
    halo(g) {  // an orthopaedic halo: a steel ring held by four pins
      add(g, new THREE.TorusGeometry(0.2, 0.012, 10, 44), mat.halo, 0, 0, 0, Math.PI / 2, 0, 0, 1, 1.12, 1);
      for (const [x, z] of [[0.13, 0.12], [-0.13, 0.12], [0.13, -0.14], [-0.13, -0.14]]) add(g, new THREE.CylinderGeometry(0.006, 0.006, 0.09, 8), mat.chrome, x * 1.1, -0.005, z * 1.1, 0, 0, 0, 1, 1, 1).lookAt(0, -0.02, 0);
      return { sink: 0.1 };
    },
  };

  // ---------- back props: built against the back at z = 0, standing up the spine, facing -z ----------
  const BACKS = {
    iv(g) {  // an IV pole strapped to the back, bag swinging at the top
      add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.95, 12), mat.chrome, 0.07, 0.28, -0.045);
      add(g, new THREE.CylinderGeometry(0.006, 0.006, 0.2, 8), mat.chrome, 0.07, 0.74, -0.045, 0, 0, Math.PI / 2);
      for (const sx of [-1, 1]) add(g, new THREE.TorusGeometry(0.012, 0.003, 6, 12, Math.PI * 1.3), mat.chrome, 0.07 + sx * 0.095, 0.73, -0.045, 0, 0, Math.PI);
      add(g, new RoundedBoxGeometry(0.09, 0.14, 0.032, 2, 0.014), mat.bag, 0.165, 0.63, -0.045);
      add(g, new RoundedBoxGeometry(0.078, 0.07, 0.026, 2, 0.01), mat.fluid, 0.165, 0.6, -0.045);
      const tube = new THREE.CatmullRomCurve3([V3(0.165, 0.555, -0.045), V3(0.2, 0.4, -0.06), V3(0.17, 0.2, -0.02), V3(0.12, 0.12, 0.02)]);
      add(g, new THREE.TubeGeometry(tube, 24, 0.004, 6), mat.tube);
      for (const y of [0.02, -0.12]) add(g, new RoundedBoxGeometry(0.3, 0.03, 0.03, 2, 0.01), mat.strap, 0, y, -0.01);
      return {};
    },
    wings(g) {  // cardboard wings, taped to the back
      const shape = new THREE.Shape();
      shape.moveTo(0, 0); shape.bezierCurveTo(0.12, 0.05, 0.3, 0.2, 0.42, 0.36); shape.lineTo(0.36, 0.2); shape.lineTo(0.38, 0.12);
      shape.lineTo(0.3, 0.06); shape.lineTo(0.31, -0.02); shape.lineTo(0.2, -0.04); shape.bezierCurveTo(0.12, -0.06, 0.04, -0.05, 0, 0);
      const wing = new THREE.ExtrudeGeometry(shape, { depth: 0.008, bevelEnabled: false });
      for (const sx of [-1, 1]) {
        add(g, wing, mat.card, sx * 0.03, 0.05, -0.03, 0, sx > 0 ? 0.35 : Math.PI - 0.35, 0);   // swept back, away from the rider
        add(g, new THREE.BoxGeometry(0.07, 0.03, 0.004), mat.tape, sx * 0.05, 0.06, -0.038, 0, 0, sx * 0.3);
      }
      add(g, new RoundedBoxGeometry(0.1, 0.09, 0.02, 2, 0.006), mat.cardEdge, 0, 0.05, -0.022);
      return {};
    },
    rocket(g) {  // stand-in for the Meshy rocket pack: twin red tanks with fins and chrome nozzles
      for (const sx of [-1, 1]) {
        add(g, new THREE.CylinderGeometry(0.048, 0.048, 0.26, 20), mat.rocket, sx * 0.065, 0.02, -0.06);
        add(g, new THREE.ConeGeometry(0.048, 0.08, 20), mat.rocket, sx * 0.065, 0.19, -0.06);
        add(g, new THREE.CylinderGeometry(0.03, 0.044, 0.05, 16, 1, true), mat.nozzle, sx * 0.065, -0.135, -0.06);
        add(g, new THREE.BoxGeometry(0.006, 0.09, 0.06), mat.rocket, sx * 0.122, -0.07, -0.06, 0, 0, sx * -0.3);
      }
      add(g, new RoundedBoxGeometry(0.09, 0.16, 0.04, 2, 0.01), mat.nozzle, 0, 0.02, -0.03);
      return {};
    },
    cape(g) {  // a hospital gown, worn as a cape and open at the back: printed cotton, flaring as it falls
      const cloth = new THREE.PlaneGeometry(0.34, 0.6, 10, 12);
      const pos = cloth.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), fall = (0.3 - y) / 0.6;   // 0 at the collar, 1 at the hem
        pos.setX(i, x * (0.85 + fall * 0.55));
        pos.setZ(i, -(0.012 + fall * 0.03) * Math.cos(x * 30 + fall * 1.5) - 0.1 * fall * fall);
      }
      cloth.computeVertexNormals();
      add(g, cloth, mat.gown, 0, -0.13, -0.035, 0.1, 0, 0);
      add(g, new THREE.TorusGeometry(0.09, 0.016, 8, 24, Math.PI), mat.gown, 0, 0.17, 0.03, -Math.PI / 2, 0, 0, 1.3, 1, 1);
      for (const sx of [-1, 1]) add(g, new THREE.CylinderGeometry(0.004, 0.004, 0.1, 6), mat.tie, sx * 0.02, 0.13, -0.03, 0, 0, sx * 0.5);
      return {};
    },
  };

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
  function make(id, slot, builder) {
    const group = new THREE.Group(), inner = new THREE.Group();
    group.name = 'outfit-' + id; group.visible = false; group.add(inner);
    const spec = builder(inner) || {};
    items[id] = { id, slot, group, inner, spec, glb: false, minY: bounds(group).min.y };
    (slot === 'hat' ? RV.head.g : RV.chest.g).add(group);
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
    holder.position.set(0, 0.09, -(size.z * k) / 2 + 0.01);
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
  const riderKey = () => (typeof MeshyRider !== 'undefined' && MeshyRider.active && MeshyRider.skin) || 'classic';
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

  function apply() {
    const worn = Wardrobe.worn();
    for (const id of Object.values(worn)) if (showpieces[id]) { const load = showpieces[id]; delete showpieces[id]; load(); }
    currentRider = riderKey();
    const fit = FIT[currentRider], helmet = helmetShown();
    for (const item of Object.values(items)) {
      const on = !xray && worn[item.slot] === item.id;
      item.group.visible = on;
      if (!on) continue;
      if (item.slot === 'hat') {
        const s = fit.s;
        let y = fit.headTop - (item.spec.sink ?? 0.04) * s;
        if (helmet) y = Math.max(y, HELMET_TOP - 0.012 - item.minY * s);
        item.group.position.set(0, y, 0);
        item.group.scale.setScalar(s);
      } else {
        item.group.position.set(0, 0, fit.back);
        item.group.scale.setScalar(currentRider === 'classic' ? 1 : 0.95);
      }
    }
    // the classic rider's own backwards cap gives way to a hat
    if (RV.head.cap) RV.head.cap.visible = !worn.hat || xray;
    setFilm(worn.film);
    applied = currentRider + helmet;
    if (typeof sceneDirty !== 'undefined') sceneDirty = true;
  }
  Wardrobe.onChange(() => apply());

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

  function update(dt) {
    if (riderKey() + helmetShown() !== applied) apply();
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
      const ws = new THREE.Vector3(); item.group.getWorldScale(ws);
      let meshes = 0; item.inner.traverse(n => { if (n.isMesh) meshes++; });
      return { id: item.id, visible: item.group.visible, parent: item.group.parent === RV.head.g ? 'head' : item.group.parent === RV.chest.g ? 'chest' : '?',
        glb: item.glb, localY: item.group.position.y, bottom: item.group.position.y + item.minY * item.group.scale.y, minWorldY: box.min.y, worldScale: ws.x / item.group.scale.x, meshes };
    };
    const helmet = safetyGear.helmet[0];
    helmet.updateWorldMatrix(true, false);
    const helmetBox = new THREE.Box3().setFromObject(helmet, true), helmetTop = bounds(helmet).max.y * helmet.scale.y + helmet.position.y;
    const hs = new THREE.Vector3(); RV.head.g.getWorldScale(hs);
    return { rider: currentRider, hat: slot('hat'), back: slot('back'), film, headTop: fit.headTop,
      tint: grade.uniforms.uXrayTint.value.toArray(), rim: xrayMat.uniforms.uColor.value.toArray(),
      helmetVisible: helmet.visible, helmetMaxWorldY: helmetBox.max.y, helmetTop, headWorldScale: hs.x, classicCap: RV.head.cap?.visible ?? null, sparks: sparksAlive };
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

  return { apply, setXray, bail, update, debug, closeUp, rider: () => currentRider, FILMS, ready: () => new Promise(resolve => { const wait = () => loading ? setTimeout(wait, 50) : resolve(); wait(); }) };
})();
