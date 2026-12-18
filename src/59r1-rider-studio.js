// A single transparent studio shot. Borrow the title rider's render rig only.
// Physics bodies and the game camera keep the exact pose they had on entry.
const RiderStudio = (() => {
  const studio = new THREE.Scene(), lens = new THREE.PerspectiveCamera(25, 1, .05, 10);
  const pose = Object.fromEntries(ORDER.map(k => [k, qE(0,0,0)]));
  const rest = Object.fromEntries(ORDER.map(k => [k, { p: V3(), q: qE(0,0,0) }]));
  const light = (color, intensity, x, y, z) => {
    const l = new THREE.DirectionalLight(color, intensity);
    l.position.set(x,y,z); studio.add(l);
  };
  studio.add(new THREE.HemisphereLight(0xfffaff, 0xffd5cb, 1.45));
  light(0xfff0df, 2.05, -3, 4, 5);
  light(0xcbeeff, 1.0, 4, 1, 3);
  light(0xffe9b0, 3.5, 2, 3, -4);
  const portraitSpan = { meshy:.565, patient:.565, pops:.8, gram:.8, punk:.8, crew:.77, disco:.77 };
  const base = studio.children.length, clear = new THREE.Color();
  const center = V3(0, .98, 0), turn = new THREE.Quaternion(), axis = V3(0,1,0);
  let target, pixels, frame, lastTime=0, focus=0, lastSkin;
  function save() {
    for (const k of ORDER) {
      rest[k].p.copy(RV[k].g.position);
      rest[k].q.copy(RV[k].g.quaternion);
    }
  }
  function restore() {
    for (const k of ORDER) {
      RV[k].g.position.copy(rest[k].p);
      RV[k].g.quaternion.copy(rest[k].q);
    }
    MeshyRider.sync();
    target?.dispose(); target = frame = pixels = null;
  }
  function stand(t, angle, rotation, id) {
    const breath = Math.sin(t * (id === 'crew' ? 4 : 2.25));
    const sway = Math.sin(t * (id === 'disco' ? 3 : 1.27));
    const beat = id === 'punk' ? .075 * Math.sin(t * 5) : 0;
    const tilt = id === 'gram' ? -.17 : -.035;
    const shake = id === 'crew' ? .034 * Math.sin(t * 13) : 0;
    pose.chest.setFromAxisAngle(axis, .04 * sway);
    pose.chest.multiply(qE(-.02 + .022 * breath, 0, (id === 'disco' ? .085 : .026) * sway));
    pose.head.copy(qE(tilt + beat + .025 * Math.sin(t * 2.8), -.46 * angle + .06 * sway + shake, -.05 + .025 * breath));
    for (const [side, s] of [['L',1],['R',-1]]) {
      pose['upperArm'+side].copy(qE(.06,0,s * (.26 + .03 * breath)));
      pose['forearm'+side].copy(qE(-.22 + .035 * sway,0,s * .11));
      pose['thigh'+side].copy(qE(0,s * .13,s * .09));
      pose['shin'+side].copy(pose['thigh'+side]);
      pose['foot'+side].copy(pose['thigh'+side]);
    }
    const parts = solvePose(center, turn.setFromAxisAngle(axis, angle + rotation), pose);
    for (const k of ORDER) {
      RV[k].g.position.copy(parts[k].p);
      RV[k].g.quaternion.copy(parts[k].q);
    }
    MeshyRider.sync(t);
  }
  // One small target on the existing WebGL context. Read asynchronously and
  // reuse the same storage for every shot until the picker closes.
  function shoot(t, angle, portrait = false, rotation = 0) {
    const size = portrait ? 280 : 512;
    if (target?.width !== size) {
      target?.dispose();
      target = new THREE.WebGLRenderTarget(size, size, { samples: 4, colorSpace: THREE.SRGBColorSpace });
      pixels = new Uint8Array(size * size * 4);
      frame = new ImageData(new Uint8ClampedArray(pixels.buffer), size, size);
    }
    const id = MeshyRider.active ? MeshyRider.skin : 'classic';
    stand(t, angle, rotation, id);
    const top = 1.66 + Outfits.FIT[id].headTop;
    const extra = Wardrobe.worn().hat && !portrait ? .24 : 0;
    // Ease in for the audition, keeping the resolution and target fixed.
    if (id!==lastSkin || t<lastTime) focus=0;
    const close = !settings.motion && MeshyRider.speaking;
    focus=damp(focus,close?1:0,close?9:6,clamp(t-lastTime,0,.10));
    lastTime=t; lastSkin=id;
    const span = portrait ? portraitSpan[id] ?? .68 : lerp(1.14+extra,(portraitSpan[id]??.68)+extra,focus);
    const y = top + extra + (portrait ? .05 : .065) - span / 2;
    lens.position.set(0, y + .09, span / (2 * Math.tan(THREE.MathUtils.degToRad(lens.fov / 2))));
    lens.lookAt(0,y,0);
    const prior = renderer.getRenderTarget(), alpha = renderer.getClearAlpha();
    renderer.getClearColor(clear);
    // These roots already have identity parents. Reference them for a single
    // synchronous draw without removing them from the game's scene graph.
    for (const k of ORDER) studio.children.push(RV[k].g);
    if (MeshyRider.active) studio.children.push(MeshyRider.figure);
    try {
      renderer.setClearColor(0, 0);
      renderer.setRenderTarget(target);
      renderer.render(studio, lens);
    } finally {
      studio.children.length = base;
      renderer.setRenderTarget(prior);
      renderer.setClearColor(clear, alpha);
    }
    const image = frame;
    return renderer.readRenderTargetPixelsAsync(target, 0, 0, size, size, pixels).then(() => image);
  }
  return {save, restore, shoot};
})();
