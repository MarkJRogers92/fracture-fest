// ================= RIDER (character) =================
// Bind pose: standing, facing +z, feet on y=0. Left side is +x.
const PARTS = {
  pelvis:    { pos: [0, 0.98, 0], col: { t: 'rbox', h: [0.15, 0.09, 0.095], r: 0.03 }, mass: 12 },
  chest:     { pos: [0, 1.3, 0], col: { t: 'rbox', h: [0.15, 0.15, 0.085], r: 0.03 }, mass: 24, parent: 'pelvis', joint: [0, 1.1, 0], type: 'sph', cone: [0, 1, 0], swing: 0.5, twist: 0.45 },
  head:      { pos: [0, 1.66, 0], col: { t: 'ball', r: 0.15 }, mass: 5, parent: 'chest', joint: [0, 1.5, 0], type: 'sph', cone: [0, 1, 0], swing: 0.75, twist: 1.0 },
  upperArmL: { pos: [0.255, 1.29, 0], col: { t: 'cap', hh: 0.1, r: 0.05 }, mass: 2.4, parent: 'chest', joint: [0.235, 1.43, 0], type: 'sph', cone: [0.75, 0.05, 0.45], swing: 1.75, twist: 1.2 },
  forearmL:  { pos: [0.255, 0.98, 0], col: { t: 'cap', hh: 0.13, r: 0.045 }, mass: 1.8, parent: 'upperArmL', joint: [0.255, 1.14, 0], type: 'rev', lim: [-2.5, 0] },
  upperArmR: { pos: [-0.255, 1.29, 0], col: { t: 'cap', hh: 0.1, r: 0.05 }, mass: 2.4, parent: 'chest', joint: [-0.235, 1.43, 0], type: 'sph', cone: [-0.75, 0.05, 0.45], swing: 1.75, twist: 1.2 },
  forearmR:  { pos: [-0.255, 0.98, 0], col: { t: 'cap', hh: 0.13, r: 0.045 }, mass: 1.8, parent: 'upperArmR', joint: [-0.255, 1.14, 0], type: 'rev', lim: [-2.5, 0] },
  thighL:    { pos: [0.1, 0.7, 0], col: { t: 'cap', hh: 0.14, r: 0.07 }, mass: 8.5, parent: 'pelvis', joint: [0.1, 0.9, 0], type: 'sph', cone: [0.1, -0.8, 0.6], swing: 1.45, twist: 0.6 },
  shinL:     { pos: [0.1, 0.3, 0], col: { t: 'cap', hh: 0.14, r: 0.055 }, mass: 3.8, parent: 'thighL', joint: [0.1, 0.5, 0], type: 'rev', lim: [0, 2.5] },
  footL:     { pos: [0.1, 0.045, 0.045], col: { t: 'rbox', h: [0.045, 0.03, 0.11], r: 0.012 }, mass: 1.1, parent: 'shinL', joint: [0.1, 0.1, 0], type: 'rev', lim: [-0.4, 0.8] },
  thighR:    { pos: [-0.1, 0.7, 0], col: { t: 'cap', hh: 0.14, r: 0.07 }, mass: 8.5, parent: 'pelvis', joint: [-0.1, 0.9, 0], type: 'sph', cone: [-0.1, -0.8, 0.6], swing: 1.45, twist: 0.6 },
  shinR:     { pos: [-0.1, 0.3, 0], col: { t: 'cap', hh: 0.14, r: 0.055 }, mass: 3.8, parent: 'thighR', joint: [-0.1, 0.5, 0], type: 'rev', lim: [0, 2.5] },
  footR:     { pos: [-0.1, 0.045, 0.045], col: { t: 'rbox', h: [0.045, 0.03, 0.11], r: 0.012 }, mass: 1.1, parent: 'shinR', joint: [-0.1, 0.1, 0], type: 'rev', lim: [-0.4, 0.8] },
};
const ORDER = ['pelvis', 'chest', 'head', 'upperArmL', 'forearmL', 'upperArmR', 'forearmR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
for (const k of ORDER) { const P = PARTS[k]; P.bind = V3(...P.pos); if (P.joint) P.J = V3(...P.joint); }
const partType = k => k.replace(/[LR]$/, '');
const partSide = k => /L$/.test(k) ? 'L' : /R$/.test(k) ? 'R' : '';

// ---------- character materials ----------
const SHIRT_COLORS = [0xe9602e, 0x287a76, 0xb43644, 0x355ca8, 0xc88218, 0x694790];
const CM = {
  skin: phys(0xe2a780, { roughness: 0.69, sheen: 0.22, sheenColor: new THREE.Color(0xff997b), sheenRoughness: 0.64, specularIntensity: 0.38 }),
  shirt: phys(0xe9602e, { roughness: 0.9, sheen: 0.7, sheenRoughness: 0.74, sheenColor: new THREE.Color(0xf4c8ab) }),
  shirtTrim: phys(0x1d2433, { roughness: 0.85, sheen: 0.6 }),
  shirtPiping: std(0xd9c89e, 0.88),
  denim: phys(0xffffff, { map: TX.denim, roughness: 0.95, sheen: 0.7, sheenRoughness: 0.8, sheenColor: new THREE.Color(0x9fbbe8) }),
  denimDark: phys(0xb6c4dc, { map: TX.denim, roughness: 0.95, sheen: 0.5 }),
  belt: std(0x4a2c1a, 0.5), buckle: std(0xd8d8d8, 0.25, 1),
  shoe: phys(0xf7f7f4, { roughness: 0.55, sheen: 0.3 }), sole: std(0xe9e2d0, 0.75), soleDark: std(0x34363b, 0.8),
  accent: std(0x00a6a6, 0.5), sock: phys(0xffffff, { roughness: 0.95, sheen: 0.8 }),
  hair: phys(0x3d2618, { roughness: 0.68, sheen: 0.45, sheenColor: new THREE.Color(0x8a5a3a) }),
  cap: phys(0x1b4f9c, { roughness: 0.84, sheen: 0.45, sheenColor: new THREE.Color(0x7fb0ff) }),
  capStitch: std(0x9d9b92, 0.9), capUnder: std(0x26323d, 0.92),
  eyeW: phys(0xf2eade, { roughness: 0.29, clearcoat: 0.3 }), iris: phys(0x6b4a2b, { roughness: 0.24, clearcoat: 0.35 }), pupilM: phys(0x050505, { roughness: 0.2, clearcoat: 0.4 }),
  glint: std(0xffffff, 0.2, 0, { emissive: 0xffffff, emissiveIntensity: 0.6 }),
  brow: std(0x2d1c12, 0.8), mouth: std(0x4a1414, 0.6), lip: std(0xb9615a, 0.5), teeth: std(0xfbf8ef, 0.3),
  watch: std(0x202226, 0.4, 0.6), watchFace: std(0xe8f4ff, 0.2, 0, { emissive: 0x335577, emissiveIntensity: 0.4 }),
};
const xrayMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uColor: { value: new THREE.Color(0.25, 0.6, 1.0) }, uAlpha: { value: 1 } },
  vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform vec3 uColor; uniform float uAlpha; varying vec3 vN; varying vec3 vV; void main(){ float f=1.-abs(dot(normalize(vN),normalize(vV))); f=pow(f,3.); gl_FragColor=vec4(uColor*f*0.4*uAlpha,1.); }`,
});
const hiddenMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
// inverted-hull cartoon outline
const outlineMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, uniforms: { uColor: { value: new THREE.Color(0x2a1a14) } },
  vertexShader: `void main(){ vec3 p = position + normal*0.0035; gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
  fragmentShader: `uniform vec3 uColor; void main(){ gl_FragColor = vec4(uColor,1.); }`,
});
const outlines = [];
for (const m of [CM.shirt, CM.denim, CM.denimDark, CM.shoe, CM.hair, CM.cap]) Look.rim(m, { strength: 0.3 });   // a sun rim on the clothes
// warm fake-subsurface rim on skin
CM.skin.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(.55,.16,.08)*pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.)*0.35;'); };

// bones (shown in x-ray). One material per bone key so injuries can be coloured individually.
const boneMats = {}, boneMeshes = {};
// Only the scan uses these meshes. Draw through solid scenery and the
// cart so a moving obstacle cannot mask the fracture after a camera cut.
function boneMat(key) {
  return boneMats[key] ??= std(0xd8cfb8, .7, 0, {
    emissive: 0xdff0ff, emissiveIntensity: 0, depthTest: false, depthWrite: false
  });
}
const RV = {}; // per part visuals
function M(geo, mat, parent, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(sx, sy, sz);
  m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function B(geo, key, parent, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = M(geo, boneMat(key), parent, x, y, z, rx, ry, rz, sx, sy, sz);
  m.castShadow = false; m.receiveShadow = false; m.visible = false; m.userData.bone = true; m.renderOrder = 10;
  (boneMeshes[key] = boneMeshes[key] || []).push(m); return m;
}
const seg = (r1, r2, len, rs = 20) => new THREE.CylinderGeometry(r1, r2, len, rs, 1, true).translate(0, -len / 2, 0);
const sph = (r, w = 24, h = 16) => new THREE.SphereGeometry(r, w, h);
const shirtProfile = [[0, -0.18], [0.152, -0.18], [0.155, -0.1], [0.158, 0], [0.172, 0.08], [0.178, 0.125], [0.15, 0.168], [0.065, 0.188], [0, 0.19]];
const jerseyBack = makeTex(256, 256, (ctx, w) => {
  ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#222730'; ctx.fillStyle = '#f8e7c2';
  ctx.font = 'bold 31px Arial'; ctx.lineWidth = 5;
  ctx.strokeText('FRACTURE CLUB', w / 2, 45); ctx.fillText('FRACTURE CLUB', w / 2, 45);
  ctx.font = '900 120px Arial Black, Arial'; ctx.lineWidth = 12;
  ctx.strokeText('206', w / 2, 175); ctx.fillText('206', w / 2, 175);
  ctx.fillRect(53, 193, 150, 5); ctx.fillRect(65, 205, 126, 3);
});
function jerseyPrint(parent, texture, side, width, height, y) {
  const geo = new THREE.PlaneGeometry(width, height, 8, 4);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), localY = p.getY(i) + y;
    const ring = shirtProfile.findIndex(([, height]) => height > localY);
    const [r0, y0] = shirtProfile[ring - 1], [r1, y1] = shirtProfile[ring];
    const radius = lerp(r0, r1, (localY - y0) / (y1 - y0));
    p.setZ(i, Math.sqrt(Math.max(0, radius * radius - x * x)) * 0.64 + 0.003);
  }
  geo.computeVertexNormals();
  const print = M(geo, std(0xffffff, 0.88, 0, { map: texture, alphaTest: 0.25, polygonOffset: true, polygonOffsetFactor: -1 }), parent, 0, y, 0, 0, side < 0 ? Math.PI : 0);
  print.castShadow = false;
}
// A single continuous face shell with a broad forehead, tapered jaw and shallow eye sockets.
function headGeometry() {
  const geo = sph(1, 40, 28);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const jaw = clamp((-y - 0.28) / 0.72, 0, 1);
    const face = Math.max(0, z);
    const socket = Math.exp(-((Math.abs(x) - 0.39) ** 2) / 0.038 - ((y - 0.23) ** 2) / 0.053) * face;
    const chin = Math.exp(-(x * x) / 0.24 - ((y + 0.69) ** 2) / 0.12) * face;
    p.setXYZ(i, x * (0.149 - 0.047 * jaw), y * 0.16, z * (z > 0 ? 0.148 : 0.154) - 0.011 * socket + 0.025 * chin);
  }
  geo.computeVertexNormals();
  return geo;
}
function capStitch(points) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 16, 0.00155, 4, false);
}
// a limb split in two halves so a fracture can visibly bend it in the middle
function limb(group, top, bottom, rT, rM, rB, matU, matL, boneKeys) {
  const L = top - bottom, h = L / 2;
  const up = new THREE.Group(); up.position.y = top; group.add(up);
  const lo = new THREE.Group(); lo.position.y = bottom; group.add(lo);
  M(seg(rT, rM, h + 0.004), matU, up); M(sph(rM, 20, 12), matU, up, 0, -h);
  const loSeg = seg(rB, rM, h + 0.004); loSeg.rotateX(Math.PI); M(loSeg, matL, lo);
  // bone halves
  for (const [k, off, shOwn] of boneKeys.keys) {
    const sh = shOwn || boneKeys.shaft || 0.015;
    const bu = new THREE.CylinderGeometry(sh, sh, h - 0.01, 12).translate(0, -h / 2, 0);
    B(bu, k, up, off, 0, 0); B(sph(sh * 1.7, 12, 8), k, up, off, -0.012, 0);
    const bl = new THREE.CylinderGeometry(sh, sh, h - 0.01, 12).translate(0, h / 2, 0);
    B(bl, k, lo, off, 0, 0); B(sph(sh * 1.7, 12, 8), k, lo, off, 0.012, 0);
    const mark = B(new THREE.TorusGeometry(sh * 1.8, sh * 0.6, 6, 14), k, up, off, -h, 0, Math.PI / 2);
    mark.userData.breakMark = true;
  }
  return { up, lo, kinked: false };
}

function buildRider() {
  for (const k of ORDER) {
    const g = new THREE.Group(); scene.add(g);
    RV[k] = { g, flesh: [], decals: [] };
  }
  // ---- pelvis ----
  {
    const g = RV.pelvis.g;
    M(new RoundedBoxGeometry(0.31, 0.2, 0.2, 4, 0.08), CM.denim, g, 0, -0.005, 0);
    for (const sx of [-1, 1]) M(sph(0.095), CM.denim, g, sx * 0.068, -0.045, -0.035, 0, 0, 0, 1, 0.95, 1);
    M(new RoundedBoxGeometry(0.322, 0.04, 0.212, 2, 0.018), CM.belt, g, 0, 0.085, 0);
    M(new RoundedBoxGeometry(0.05, 0.034, 0.012, 2, 0.006), CM.buckle, g, 0, 0.085, 0.108);
    for (const sx of [-1, 1]) M(new RoundedBoxGeometry(0.09, 0.1, 0.012, 2, 0.008), CM.denimDark || CM.denim, g, sx * 0.07, -0.035, -0.128, 0.15);
    B(new THREE.TorusGeometry(0.085, 0.022, 8, 24), 'pelvis', g, 0, -0.02, 0, Math.PI / 2 - 0.3, 0, 0, 1, 0.8, 1);
    for (const sx of [-1, 1]) B(sph(0.07, 14, 10), 'pelvis', g, sx * 0.085, 0.02, -0.01, 0, 0, sx * 0.4, 1, 0.75, 0.38);
    B(new THREE.ConeGeometry(0.035, 0.08, 8), 'sacrum', g, 0, -0.02, -0.06, Math.PI, 0, 0);
    B(sph(0.014, 8, 6), 'coccyx', g, 0, -0.075, -0.06);
    for (let i = 0; i < 3; i++) B(new THREE.CylinderGeometry(0.024, 0.024, 0.028, 10), 'spineL', g, 0, 0.03 + i * 0.038, -0.04);
  }
  // ---- chest ----
  {
    const g = RV.chest.g;
    const pts = shirtProfile.map(([r, y]) => new THREE.Vector2(r, y));
    M(new THREE.LatheGeometry(pts, 36), CM.shirt, g, 0, 0, 0, 0, 0, 0, 1, 1, 0.64);
    M(new THREE.TorusGeometry(0.154, 0.013, 8, 36), CM.shirt, g, 0, -0.172, 0, Math.PI / 2, 0, 0, 1, 0.64, 1);
    M(new THREE.CylinderGeometry(0.05, 0.056, 0.11, 18), CM.skin, g, 0, 0.215, 0);
    M(new THREE.TorusGeometry(0.058, 0.012, 8, 24), CM.shirtTrim, g, 0, 0.18, 0.004, Math.PI / 2, 0, 0, 1, 0.9, 1);
    // Hem, separate stitched collar and twin bands on both sleeves.
    M(new THREE.TorusGeometry(.154,.005,6,36),CM.shirtPiping,g,0,-.145,0,Math.PI/2,0,0,1,.647,1);
    M(new THREE.TorusGeometry(.073,.004,6,28),CM.shirtPiping,g,0,.18,.003,Math.PI/2,0,0,1,.93,1);
    jerseyPrint(g, TX.logo, 1, 0.185, 0.139, 0.032);
    jerseyPrint(g, jerseyBack, -1, 0.255, 0.25, 0.014);
    for (let i = 0; i < 8; i++) {
      const y = -0.1 + i * 0.03, R = 0.125 - Math.abs(i - 3) * 0.006 - (i > 5 ? (i - 5) * 0.012 : 0);
      for (const side of ['L', 'R']) {
        const half = new THREE.TorusGeometry(R, 0.011, 6, 18, Math.PI);
        const m = B(half, 'ribs-' + side, g, 0, y, -0.005, Math.PI / 2, 0, side === 'L' ? -Math.PI / 2 : Math.PI / 2, 1, 0.62, 1);
        m.userData.rib = i + 3;
      }
    }
    B(new THREE.BoxGeometry(0.028, 0.15, 0.014), 'sternum', g, 0, 0.03, 0.08);
    for (const side of ['L', 'R']) {
      const sx = side === 'L' ? 1 : -1;
      B(new THREE.CapsuleGeometry(0.011, 0.12, 4, 8), 'clavicle-' + side, g, sx * 0.08, 0.155, 0.045, 0, 0.2 * sx, Math.PI / 2 - 0.12 * sx);
      B(sph(0.06, 12, 8), 'scapula-' + side, g, sx * 0.095, 0.07, -0.07, 0, 0, 0, 1, 1.2, 0.25);
    }
    const vertebrae = [];
    for (let i = 0; i < 9; i++) {
      const bend = i / 8;
      vertebrae.push(new THREE.CylinderGeometry(.023,.026,.034,10)
        .translate(0,-.16 + i*.043, -.059 + .045 * bend**4));
    }
    B(mergeGeometries(vertebrae), 'spineT', g);
  }
  // ---- head ----
  {
    const g = RV.head.g;
    M(headGeometry(), CM.skin, g);
    for (const sx of [-1, 1]) {
      M(sph(0.042, 16, 12), CM.skin, g, sx * 0.147, -0.005, -0.008, 0, 0, 0, 0.45, 1, 0.72);
      M(sph(0.022, 10, 8), CM.lip, g, sx * 0.155, -0.005, -0.008, 0, 0, 0, 0.3, 0.6, 0.45);
    }
    M(sph(0.026, 18, 12), CM.skin, g, 0, 0.012, 0.144, -0.3, 0, 0, 0.68, 1.8, 0.9);
    M(sph(0.024, 16, 12), CM.skin, g, 0, -0.016, 0.157, 0, 0, 0, 1, 0.82, 1.02);
    const face = { eyes: [], lids: [], closedEyes: [], brows: [] };
    for (const sx of [-1, 1]) {
      const eye = new THREE.Group(); eye.position.set(sx * 0.052, 0.034, 0.118); eye.scale.set(0.95, 0.78, 0.83); g.add(eye);
      M(sph(0.036, 24, 16), CM.eyeW, eye);
      const pupil = new THREE.Group(); eye.add(pupil);
      M(sph(0.021, 16, 12), CM.iris, pupil, 0, 0, 0.025, 0, 0, 0, 1, 1, 0.55);
      M(sph(0.0095, 12, 8), CM.pupilM, pupil, 0, 0, 0.0335, 0, 0, 0, 1, 1, 0.4);
      M(sph(0.0045, 8, 6), CM.glint, pupil, 0.006, 0.007, 0.036).castShadow = false;
      const lid = M(new THREE.SphereGeometry(0.0385, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), CM.skin, eye);
      const lidLo = M(new THREE.SphereGeometry(0.0382, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), CM.skin, eye);
      const closed = M(new THREE.CapsuleGeometry(0.0045, 0.043, 3, 8), CM.brow, g, sx * 0.052, 0.032, 0.133, 0, 0, Math.PI / 2 + sx * 0.12);
      const brow = M(new THREE.CapsuleGeometry(0.009, 0.041, 4, 8), CM.brow, g, sx * 0.053, 0.075, 0.122, 0, 0, Math.PI / 2);
      face.eyes.push({ eye, pupil }); face.lids.push({ lid, lidLo }); face.closedEyes.push(closed); face.brows.push({ brow, sx });
    }
    face.smile = M(new THREE.TorusGeometry(0.032, 0.007, 8, 20, Math.PI), CM.mouth, g, 0, -0.047, 0.144, 0, 0, Math.PI, 1, 0.48, 0.85);
    face.oMouth = M(sph(0.025, 16, 12), CM.mouth, g, 0, -0.066, 0.149, 0, 0, 0, 1, 1.25, 0.45);
    // Recess the tongue and incisors into the open mouth so they travel with
    // the jaw and stay hidden for a smile, a wince or a closed-eye reaction.
    face.tongue = M(sph(.012, 10, 6), CM.lip, face.oMouth, 0,-.013,.019,0,0,0,1.22,.47,.36);
    face.inc = M(new RoundedBoxGeometry(.028,.006,.006,1,.002),CM.teeth,face.oMouth,0,.014,.020);
    face.tongue.castShadow = face.inc.castShadow = false;
    face.grim = new THREE.Group(); face.grim.position.set(0, -0.065, 0.150); g.add(face.grim);
    M(new RoundedBoxGeometry(0.075, 0.026, 0.012, 2, 0.006), CM.mouth, face.grim);
    M(new RoundedBoxGeometry(0.066, 0.016, 0.01, 1, 0.003), CM.teeth, face.grim, 0, 0, 0.004);
    RV.head.face = face;
    // hair + backwards cap
    // hair: back/sides dome with the face cut out, plus a short top crown whose front edge sits above the brows
    M(new THREE.SphereGeometry(0.157, 32, 16, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9, 0, Math.PI * 0.62), CM.hair, g, 0, 0.01, -0.006, -0.18, 0, 0, 1.0, 1.06, 1.04);
    M(new THREE.SphereGeometry(0.1575, 32, 10, 0, Math.PI * 2, 0, Math.PI * 0.33), CM.hair, g, 0, 0.01, -0.006, -0.05, 0, 0, 1.0, 1.06, 1.04);
    for (const sx of [-1, 1]) M(new RoundedBoxGeometry(0.02, 0.055, 0.04, 2, 0.008), CM.hair, g, sx * 0.146, 0.035, 0.03);
    const cap = new THREE.Group(); cap.position.set(0, 0.022, -0.005); cap.rotation.x = 0.12; g.add(cap);
    RV.head.cap = cap;   // a Wardrobe hat replaces it (59i-outfits.js)
    const capRadius = 0.163;
    M(new THREE.SphereGeometry(capRadius, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.42), CM.cap, cap, 0, 0, 0, 0, 0, 0, 1, 1.02, 1.04);
    M(new THREE.TorusGeometry(0.158, 0.005, 6, 32), CM.capUnder, cap, 0, 0.04, 0, Math.PI / 2, 0, 0, 1, 1.04, 1);
    const seams = [];
    for (let panel = 0; panel < 4; panel++) {
      const phi = Math.PI * (0.25 + panel * 0.5);
      const points = Array.from({ length: 8 }, (_, i) => {
        const theta = (0.08 + i * 0.166) * 1.03, r = capRadius + 0.0013;
        return V3(r * Math.cos(phi) * Math.sin(theta), r * 1.02 * Math.cos(theta), r * 1.04 * Math.sin(phi) * Math.sin(theta));
      });
      seams.push(capStitch(points));
    }
    M(mergeGeometries(seams), CM.capStitch, cap).castShadow = false;
    M(new THREE.CylinderGeometry(0.113, 0.113, 0.014, 28, 1, false, Math.PI / 2, Math.PI), CM.cap, g, 0, 0.045, -0.115, -0.28, 0, 0, 1, 1, 1.27);
    M(sph(0.013, 10, 8), CM.cap, cap, 0, 0.164, 0, 0, 0, 0, 1, 0.5, 1);
    // A tapered cranium, recessed orbits and a separate jaw read from
    // the side as well as head-on. All parts follow the same head socket.
    const cranium = sph(.124, 28, 20), pos = cranium.attributes.position;
    for (let i=0; i<pos.count; i++) {
      const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i);
      const taper = THREE.MathUtils.smoothstep(-y,.002,.112);
      const socket = Math.exp(-((Math.abs(x)-.046)**2 + (y+.023)**2) / .0011);
      pos.setXYZ(i,x*(1-.31*taper),y*(y>0 ? .93 : .84),z>0 ? z-.031*socket : z*(1-.39*taper));
    }
    cranium.computeVertexNormals();
    B(cranium,'skull',g,0,.035,-.012);
    const dark = new THREE.MeshBasicMaterial({color:0x081322});
    const jaw = [new THREE.TorusGeometry(.065,.012,7,24,Math.PI).rotateX(Math.PI/2).translate(0,-.092,.04)];
    for (const side of [-1,1]) {
      B(new THREE.TorusGeometry(.029,.008,7,18),'orbital',g,side*.046,.016,.097,0,side*.32,0,1,.87,1);
      const socket = B(sph(.027,12,9),'orbital',g,side*.046,.016,.095,0,side*.32,0,1,.84,.5);
      socket.material=dark; socket.userData.hole=true;
      jaw.push(new THREE.CylinderGeometry(.012,.014,.077,10).rotateX(-.48).translate(side*.063,-.06,.024));
      jaw.push(sph(.016,10,7).translate(side*.064,-.03,.008));
    }
    for (let i=-3; i<=3; i++) jaw.push(new THREE.BoxGeometry(.011,.016,.013).translate(i*.012,-.077,.099-.0012*i*i));
    B(mergeGeometries(jaw),'jaw',g);
    B(new THREE.ConeGeometry(.014,.039,6),'nasal',g,0,-.006,.116,.4,0,0);
    // The cervical section belongs to the head. It meets the chest at
    // the neck joint even when a rider folds forward on landing.
    const neck = [];
    for (let i=0; i<5; i++) neck.push(new THREE.CylinderGeometry(.019,.021,.022,9)
      .translate(0,-.154 + i*.025,-.008 - i*.005));
    B(mergeGeometries(neck),'neck',g);
  }
  // ---- arms ----
  for (const k of ['upperArmL', 'upperArmR']) {
    const g = RV[k].g, sd = partSide(k);
    RV[k].limb = limb(g, 0.14, -0.15, 0.052, 0.048, 0.045, CM.skin, CM.skin, { keys: [['humerus-' + sd, 0, 0.02]] });
    M(seg(0.064, 0.06, 0.15), CM.shirt, RV[k].limb.up, 0, 0.012);
    for(const y of [-.048,-.032])M(new THREE.CylinderGeometry(.0625,.0625,.008,16),CM.shirtPiping,RV[k].limb.up,0,y);
    M(new THREE.TorusGeometry(0.06, 0.008, 8, 24), CM.shirtTrim || CM.shirt, RV[k].limb.up, 0, -0.138, 0, Math.PI / 2);
    M(new THREE.TorusGeometry(0.061, 0.0028, 6, 24), CM.shirtPiping, RV[k].limb.up, 0, -0.126, 0, Math.PI / 2).castShadow = false;
    M(sph(0.066, 20, 14), CM.shirt, g, 0, 0.13, 0, 0, 0, 0, 1, 0.9, 1);
    M(sph(0.045, 16, 12), CM.skin, g, 0, -0.15, 0);
    B(sph(0.025, 10, 8), 'shoulder-' + sd, g, 0, 0.14, 0);
  }
  for (const k of ['forearmL', 'forearmR']) {
    const g = RV[k].g, sd = partSide(k), sx = sd === 'L' ? 1 : -1;
    const lb = RV[k].limb = limb(g, 0.16, -0.11, 0.045, 0.041, 0.034, CM.skin, CM.skin, { keys: [['radius-' + sd, 0.014, 0.013], ['ulna-' + sd, -0.014, 0.013]] });
    const hand = RV[k].hand = new THREE.Group(); hand.position.y = 0; lb.lo.add(hand);
    M(new RoundedBoxGeometry(0.032, 0.085, 0.075, 3, 0.014), CM.skin, hand, 0, -0.05, 0.004);
    for (let i = 0; i < 4; i++) M(new THREE.CapsuleGeometry(0.0095, 0.032, 4, 8), CM.skin, hand, -sx * 0.004, -0.105 + Math.abs(i - 1.5) * 0.004, -0.026 + i * 0.0175, 0, 0, sx * 0.25);
    M(new THREE.CapsuleGeometry(0.011, 0.03, 4, 8), CM.skin, hand, -sx * 0.01, -0.045, 0.045, 0.7, 0, 0);
    if (sd === 'L') { M(new THREE.TorusGeometry(0.037, 0.008, 6, 20), CM.watch, lb.lo, 0, 0.012, 0, Math.PI / 2); M(new THREE.CylinderGeometry(0.016, 0.016, 0.008, 16), CM.watchFace, lb.lo, sx * 0.04, 0.012, 0, 0, 0, Math.PI / 2); }
    for (let i = 0; i < 3; i++) B(sph(0.012, 8, 6), 'wrist-' + sd, hand, 0, -0.012, -0.015 + i * 0.015);
    for (let i = 0; i < 4; i++) B(new THREE.CapsuleGeometry(0.0045, 0.07, 3, 6), 'hand-' + sd, hand, 0, -0.07, -0.026 + i * 0.0175);
    B(sph(0.02, 10, 8), 'elbow-' + sd, g, 0, 0.16, 0);
  }
  // ---- legs ----
  for (const k of ['thighL', 'thighR']) {
    const g = RV[k].g, sd = partSide(k), sx = sd === 'L' ? 1 : -1;
    RV[k].limb = limb(g, 0.2, -0.2, 0.086, 0.076, 0.064, CM.denim, CM.denim, { keys: [['femur-' + sd, 0, 0.026]] });
    M(sph(0.087, 20, 14), CM.denim, g, 0, 0.2, 0);
    M(sph(0.064, 20, 14), CM.denim, g, 0, -0.2, 0.004);
    B(sph(0.03, 10, 8), 'hip-' + sd, g, -sx * 0.03, 0.2, 0);
  }
  for (const k of ['shinL', 'shinR']) {
    const g = RV[k].g, sd = partSide(k), sx = sd === 'L' ? 1 : -1;
    const lb = RV[k].limb = limb(g, 0.2, -0.2, 0.063, 0.058, 0.052, CM.denim, CM.denim, { keys: [['tibia-' + sd, -sx * 0.008, 0.019], ['fibula-' + sd, sx * 0.026, 0.011]] });
    M(new THREE.TorusGeometry(0.056, 0.016, 8, 24), CM.denimDark, lb.lo, 0, 0.075, 0, Math.PI / 2);
    M(new THREE.CylinderGeometry(0.046, 0.044, 0.07, 18), CM.sock, lb.lo, 0, 0.02, 0);
    B(sph(0.022, 10, 8), 'knee-' + sd, g, 0, 0.2, 0.01);
  }
  for (const k of ['footL', 'footR']) {
    const g = RV[k].g, sd = partSide(k), sx = sd === 'L' ? 1 : -1;
    M(new RoundedBoxGeometry(0.1, 0.07, 0.24, 4, 0.034), CM.shoe, g, 0, 0.004, 0.005);
    M(sph(0.05, 16, 12), CM.shoe, g, 0, 0.0, 0.09, 0, 0, 0, 1, 0.72, 0.9);
    M(new RoundedBoxGeometry(0.108, 0.026, 0.256, 3, 0.012), CM.sole, g, 0, -0.033, 0.006);
    M(new RoundedBoxGeometry(0.104, 0.008, 0.25, 2, 0.004), CM.soleDark, g, 0, -0.047, 0.006);
    for (const sxx of [-1, 1]) M(new RoundedBoxGeometry(0.004, 0.022, 0.14, 1, 0.002), CM.accent, g, sxx * 0.051, 0.0, -0.005, 0.12);
    for (let i = 0; i < 4; i++) M(new RoundedBoxGeometry(0.06, 0.006, 0.012, 1, 0.003), CM.shoe, g, 0, 0.04 - i * 0.002, 0.02 + i * 0.022);
    M(new THREE.TorusGeometry(0.045, 0.012, 8, 20), CM.soleDark, g, 0, 0.038, -0.05, Math.PI / 2);
    B(sph(0.022, 10, 8), 'foot-' + sd, g, 0, -0.005, -0.07);
    for (let i = 0; i < 5; i++) B(new THREE.CapsuleGeometry(0.006, 0.08, 3, 6), 'foot-' + sd, g, -0.032 + i * 0.016, -0.01, 0.05, Math.PI / 2, 0, 0);
    B(sph(0.02, 10, 8), 'ankle-' + sd, g, 0, 0.055, -0.045);
  }
  const SHELL = new Set([CM.skin, CM.shirt, CM.denim, CM.shoe, CM.hair, CM.cap]);
  for (const k of ORDER) Look.shadeGroup(RV[k].g, [CM.shirt]);   // the shirt darkens toward the waist and cuffs
  for (const k of ORDER) {
    const list = []; RV[k].g.traverse(o => { if (o.isMesh && !o.userData.bone) list.push(o); });
    for (const o of list) {
      o.userData.mat = o.material; RV[k].flesh.push(o);
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const r = o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z);
      if (SHELL.has(o.material) && r >= 0.04) {
        o.userData.shell = true;
        const ol = new THREE.Mesh(o.geometry, outlineMat); ol.castShadow = false; ol.userData.outline = true; o.add(ol); outlines.push(ol);
      }
    }
  }
}
buildRider();
// The spine and shoes settle independently on stairs. Add four tight
// contact patches to the same instanced batch as the pelvis and cart.
for(const [part,radius,rest] of [['chest',.31,.12],['head',.22,.15],['footL',.16,.065],['footR',.16,.065]]){
  Look.contact.add(RV[part].g,radius,'contact-'+part,{
    rest, fade:.47, weight:.75, when:()=>!(Replay.active ? Replay.riderAttached : G.riderAttached)
  });
}

// ---------- expressions ----------
let currentFace = '';
function setFace(name) {
  if (name === currentFace) return; currentFace = name;
  const f = RV.head.face;
  const ko = name === 'ko';
  for(const e of f.eyes)e.pupil.rotation.set(0,0,0);
  f.smile.visible = name === 'happy' || name === 'relief';
  f.oMouth.visible = name === 'scared' || ko;
  f.oMouth.scale.set(ko ? 0.7 : 1, ko ? 0.6 : 1.25, 0.45);
  f.inc.visible = f.tongue.visible = !ko;
  f.smile.rotation.z = Math.PI;
  f.grim.rotation.z = -.12;
  f.grim.visible = name === 'pain';
  for (let i = 0; i < 2; i++) {
    f.closedEyes[i].visible = ko;
    f.eyes[i].eye.visible = !ko;
    const { lid, lidLo } = f.lids[i];
    lid.rotation.x = name === 'scared' ? -1.35 : name === 'pain' ? 0.25 : -0.75;
    lidLo.rotation.x = name === 'pain' ? -0.35 : 0.55;
    f.eyes[i].pupil.scale.setScalar(name === 'scared' ? 0.72 : 1);
    const b = f.brows[i];
    b.brow.position.y = name === 'scared' ? 0.09 : name === 'pain' ? 0.064 : 0.075;
    b.brow.rotation.z = Math.PI / 2 + b.sx * (name === 'pain' ? -0.35 : name === 'scared' ? 0.25 : 0.05);
  }
}
setFace('happy');
// Glance toward a turn, anticipate the push, then squint at the impact.
// Motion runs from the simulation clock, without an additional render pass.
function animateExpression(t){
  if(MeshyRider.active||G.xrayOn||currentFace==='ko')return;
  const f=RV.head.face;
  const blink=settings.motion?0:Math.max(0,1-Math.abs((t%3.7)-3.5)*14);
  const acting = RiderMotion.acting, scared = currentFace === 'scared', tense = acting.x;
  if(settings.motion)t=0;
  const glance=clamp(acting.w,-.42,.42);
  for(let i=0;i<2;i++){
    const {brow,sx}=f.brows[i];
    const wincing=currentFace==='pain';
    brow.position.y=scared?.087:wincing?.064:.075-tense*.007+sx*glance*.014;
    brow.rotation.z=Math.PI/2+sx*(wincing?-.35:scared?.25:.05-.31*tense);
    f.eyes[i].pupil.rotation.y=glance;
    f.eyes[i].pupil.rotation.x=scared?.27:Math.sin(t*2.7)*.07;
    f.lids[i].lid.rotation.x=lerp(scared?-1.35:currentFace==='pain'?.25:-.75+tense*.34,.24,Math.max(blink, acting.y));
    f.lids[i].lidLo.rotation.x=lerp(currentFace==='pain'?-.35:.55,-.3,Math.max(blink, acting.y));
  }
  if(scared)f.oMouth.scale.set(1.1+.13*Math.sin(t*12),1.19+.19*Math.sin(t*16),.45);
  if(currentFace==='relief') f.smile.rotation.z=Math.PI-.14+.035*glance;
  if(currentFace==='happy') f.smile.rotation.z=Math.PI+.17*tense+.18*glance;
}

// ---------- shopping cart visuals ----------
const cartGroup = new THREE.Group(); scene.add(cartGroup);
const cartWheels = [];
const cartWheelPositions = [[-0.24, -0.37], [0.24, -0.37], [-0.22, 0.31], [0.22, 0.31]];
const wheelMatrix = new THREE.Matrix4(), casterTilt = new THREE.Matrix4();
const CART_WHEEL_RADIUS = 0.065;
let onWheelPhase = null; // set by 36-vehicles.js so other rides can spin their own wheels
function setCartWheelPhase(phase) {
  cartGroup.userData.wheelPhase = phase;
  onWheelPhase?.(phase);
  for (const wheel of cartWheels) {
    for (const [index, [x, z]] of cartWheelPositions.entries()) {
      wheelMatrix.makeRotationX(phase % (Math.PI * 2));
      const bend = cartGroup.userData.bend;
      if (bend) {
        const near = (1 + Math.sign(x) * bend.side) * (1 + Math.sign(z) * bend.end) * .25;
        const wobble = settings.motion ? 0 : .095 * Math.sin(phase + index);
        wheelMatrix.premultiply(casterTilt.makeRotationZ(Math.sign(x) * bend.amount * near * (.35 + wobble)));
      }
      wheelMatrix.setPosition(x, CART_WHEEL_RADIUS, z);
      wheel.setMatrixAt(index, wheelMatrix);
    }
    wheel.instanceMatrix.needsUpdate = true;
  }
}
{
  const chrome = std(0xc1c8d0, 0.3, 0.95), plastic = std(0xbb372c, 0.58, 0.05), wheelM = std(0x26282c, 0.82), hub = std(0xa6adb3, 0.38, 0.78);
  const bars = [];
  const bar = (a, b, r = 0.0055) => { const c = capsuleBetween(a, b, r); const g = new THREE.CylinderGeometry(r, r, c.len, 8, 1); g.applyQuaternion(c.q); g.translate(c.mid.x, c.mid.y, c.mid.z); bars.push(g); };
  const y0 = 0.46, y1 = 0.96, xw = 0.3, zb = 0.43, zt = 0.47;
  for (let z = -zb; z <= zb + 1e-3; z += 0.055) for (const sx of [-1, 1]) bar(V3(sx * xw, y0, z), V3(sx * (xw + 0.02), y1, z * (zt / zb)));
  for (let x = -xw; x <= xw + 1e-3; x += 0.055) for (const sz of [-1, 1]) bar(V3(x, y0, sz * zb), V3(x * 1.06, y1, sz * zt));
  for (let i = 0; i <= 6; i++) {
    const t = i / 6, y = lerp(y0, y1, t), xx = lerp(xw, xw + 0.02, t), zz = lerp(zb, zt, t);
    const wire = i === 6 ? 0.011 : i === 0 ? 0.008 : 0.0055;
    bar(V3(-xx, y, -zz), V3(xx, y, -zz), wire); bar(V3(-xx, y, zz), V3(xx, y, zz), wire);
    bar(V3(-xx, y, -zz), V3(-xx, y, zz), wire); bar(V3(xx, y, -zz), V3(xx, y, zz), wire);
  }
  for (let x = -xw; x <= xw + 1e-3; x += 0.06) bar(V3(x, y0, -zb), V3(x, y0, zb));
  for (let z = -zb; z <= zb + 1e-3; z += 0.06) bar(V3(-xw, y0, z), V3(xw, y0, z));
  for (const sx of [-1, 1]) {
    bar(V3(sx * 0.27, 0.13, -0.38), V3(sx * 0.29, y0, -0.42), 0.012); bar(V3(sx * 0.24, 0.13, 0.36), V3(sx * 0.28, y0, 0.4), 0.012);
    bar(V3(sx * 0.27, 0.13, -0.38), V3(sx * 0.24, 0.13, 0.36), 0.012);
    bar(V3(sx * 0.32, y1, -zt), V3(sx * 0.33, 1.02, -0.56), 0.012);
  }
  for (let x = -0.24; x <= 0.241; x += 0.06) bar(V3(x, 0.16, -0.3), V3(x, 0.16, 0.3), 0.004);
  bar(V3(-0.24, 0.16, -0.3), V3(0.24, 0.16, -0.3), 0.006); bar(V3(-0.24, 0.16, 0.3), V3(0.24, 0.16, 0.3), 0.006);
  const frame = new THREE.Mesh(mergeGeometries(bars), chrome); frame.name = 'cart-frame'; frame.castShadow = true; frame.receiveShadow = true; cartGroup.add(frame);
  const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.62, 4, 12), plastic); handle.rotation.z = Math.PI / 2; handle.position.set(0, 1.02, -0.56); handle.castShadow = true; cartGroup.add(handle);
  for (const sx of [-1, 1]) { const ec = new THREE.Mesh(sph(0.027, 12, 8), plastic); ec.position.set(sx * 0.33, 1.02, -0.56); cartGroup.add(ec); }
  const rim = new THREE.Mesh(new RoundedBoxGeometry(0.66, 0.035, 0.035, 2, 0.012), plastic); rim.position.set(0, y1 + 0.012, zt); cartGroup.add(rim);
  const seat = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.012, 0.18, 2, 0.005), plastic); seat.position.set(0, 0.9, -0.36); seat.rotation.x = 0.5; cartGroup.add(seat);
  const cartPlate = makeTex(256, 112, (ctx, w, h) => {
    ctx.fillStyle = '#a73129'; ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 4; ctx.strokeStyle = '#ead2a8'; ctx.strokeRect(7, 7, w - 14, h - 14);
    ctx.fillStyle = '#f2dbb5'; ctx.textAlign = 'center'; ctx.font = 'bold 45px Arial'; ctx.fillText('VALUE MART', w / 2, 62, w - 34);
    ctx.font = 'bold 21px Arial'; ctx.fillText('CART 206', w / 2, 89);
    ctx.beginPath(); ctx.arc(21, 20, 4, 0, Math.PI * 2); ctx.arc(w - 21, 20, 4, 0, Math.PI * 2); ctx.fill();
  });
  const plateMat = std(0xffffff, 0.7, 0, { map: cartPlate });
  cartGroup.userData.paint = { frame: chrome, accent: plastic };   // repainted by Unlocks
  M(new RoundedBoxGeometry(0.38, 0.137, 0.019, 2, 0.009), plastic, cartGroup, 0, 0.84, 0.47);
  M(new THREE.PlaneGeometry(0.372, 0.129), plateMat, cartGroup, 0, 0.84, 0.481).castShadow = false;
  for (const side of [-1, 1]) {
    M(new RoundedBoxGeometry(0.023, 0.106, 0.26, 2, 0.009), plastic, cartGroup, side * 0.316, 0.81, 0.015);
    M(new THREE.PlaneGeometry(0.25, 0.097), plateMat, cartGroup, side * 0.328, 0.81, 0.015, 0, side * Math.PI / 2).castShadow = false;
  }
  const casterMount = mergeGeometries([
    new RoundedBoxGeometry(0.075, 0.022, 0.068, 2, 0.008).translate(0, 0.067, 0.02),
    ...[-1, 1].map(side => new RoundedBoxGeometry(0.009, 0.068, 0.037, 2, 0.004).rotateX(-0.26).translate(side * 0.029, 0.025, 0.01)),
  ]);
  const tire = mergeGeometries([
    new THREE.CylinderGeometry(0.06, 0.06, 0.046, 24).rotateZ(Math.PI / 2),
    new THREE.TorusGeometry(0.059, 0.004, 6, 24).rotateY(Math.PI / 2),
  ]);
  const rotatingHubs = mergeGeometries([
    new THREE.CylinderGeometry(0.034, 0.034, 0.049, 6).rotateZ(Math.PI / 2),
    ...[0, Math.PI / 2, Math.PI, 3 * Math.PI / 2].map(angle =>
      new THREE.BoxGeometry(0.056, 0.01, 0.013).translate(0, 0.029, 0).rotateX(angle)),
  ]);
  const casterParts = [
    [casterMount, chrome, false], [tire, wheelM, true], [rotatingHubs, hub, true],
    [new THREE.CylinderGeometry(0.012, 0.012, 0.065, 6).rotateZ(Math.PI / 2), chrome, false],
  ];
  for (const [geometry, material, rotates] of casterParts) {
    const instances = new THREE.InstancedMesh(geometry, material, cartWheelPositions.length);
    cartWheelPositions.forEach(([x, z], i) => instances.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, CART_WHEEL_RADIUS, z)));
    if (rotates) {
      instances.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      cartWheels.push(instances);
    }
    instances.castShadow = true;
    instances.receiveShadow = true;
    cartGroup.add(instances);
  }
  Look.shadeGroup(cartGroup, [chrome]);   // the frame darkens toward the wheels; repaints keep the same material
  Look.rim(chrome); Look.rim(plastic);
  for (const o of cartGroup.children) if (o.isMesh && o.material === plastic) Look.outline(o, { width: 0.006 });   // the handle and seat flap
  setCartWheelPhase(0);
}
const CART_START = V3(-1.25, TOP_Y, -17);
const RIDER_IN_CART = V3(0, 0.65, -0.21); // pelvis position in cart space

// Knees tucked above the basket floor, hands braced on the side rails (root-relative rotations)
const qE = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'XYZ'));
const SEAT_POSE = {
  pelvis: qE(-0.12, 0, 0), chest: qE(0.06, 0, 0), head: qE(0.08, 0, 0),
  upperArmL: qE(-0.52, 0, 0.26), forearmL: qE(-1.99, 0, -0.035),
  upperArmR: qE(-0.52, 0, -0.26), forearmR: qE(-1.99, 0, 0.035),
  thighL: qE(-2.76, 0, 0.12), shinL: qE(-0.61, 0, 0.03), footL: qE(-0.06, 0, 0),
  thighR: qE(-2.76, 0, -0.12), shinR: qE(-0.61, 0, -0.03), footR: qE(-0.06, 0, 0),
};
// forward kinematics: world transform of each part from a root transform and a pose
const FK = {}; for (const k of ORDER) FK[k] = { p: V3(), q: new THREE.Quaternion() };
function solvePose(rootPos, rootQuat, pose) {
  for (const k of ORDER) {
    const P = PARTS[k], o = FK[k];
    o.q.copy(rootQuat).multiply(pose[k]);
    if (!P.parent) { o.p.copy(rootPos); continue; }
    const pp = FK[P.parent];
    _v.copy(P.J).sub(PARTS[P.parent].bind).applyQuaternion(pp.q).add(pp.p);
    o.p.copy(P.bind).sub(P.J).applyQuaternion(o.q).add(_v);
  }
  return FK;
}
