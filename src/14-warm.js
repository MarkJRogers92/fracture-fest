// ================= WARM-UP =================
// A material's shader is built, and its textures and shapes uploaded, the first time it is drawn. Much of a crash
// stays hidden until the crash: the X-ray skeleton, impact debris, the fans who step into the front row near the
// landing. Their first frame used to stall for 30-90 ms at the most dramatic moment of the first run.
// Warm-up draws all of it once, off screen, while nothing is moving: on the loading screen, on a course's first visit
// and when a model finishes loading. It remembers what it has drawn, so a later pass only draws what is new.
const Warm = (() => {
  let done = new WeakSet(), signature = '', target = null, pending = false;
  const templates = new Set();   // kept out of the scene and cloned in later (the fans)
  const looks = [];              // switches that swap materials, warmed both ways (the X-ray)
  const drawable = o => o.isMesh || o.isPoints || o.isLine || o.isSprite;
  const materials = o => [].concat(o.material).filter(Boolean);
  const fresh = o => materials(o).some(m => !done.has(m)) || (o.geometry && !done.has(o.geometry));

  // Shaders depend on the lights, fog, environment and shadow setting as well as the material: a change to those
  // rebuilds them all, so the record starts again.
  function lighting(scene) {
    const lights = [];
    scene.traverseVisible(o => { if (o.isLight) lights.push(o.type + (o.castShadow ? '*' : '')); });
    return [renderer.shadowMap.enabled, renderer.shadowMap.type, scene.fog?.type, scene.environment?.uuid, lights.sort().join()].join('|');
  }

  // skip(object): a subtree to leave out (another course's cached set)
  function run(skip = () => false) {
    pending = false;
    const now = lighting(scene);
    if (now !== signature) { done = new WeakSet(); signature = now; }
    const undo = [], parked = [];
    const set = (o, key, value) => { if (o[key] !== value) { undo.push([o, key, o[key]]); o[key] = value; } };
    for (const t of templates) if (!t.parent) { scene.add(t); parked.push(t); }
    try {
      for (const on of looks.length ? [true, false] : [false]) {
        for (const l of looks) l(on);
        // the overlay (pop-up words over the crash) is drawn without fog or lights, so its shaders are its own
        for (const world of [scene, overlayScene]) {
          const draw = [];
          (function walk(o) {
            if (o !== world && skip(o)) return;
            if (drawable(o) && fresh(o)) draw.push(o);
            for (const c of o.children) walk(c);
          })(world);
          if (!draw.length) continue;
          const mark = undo.length;
          for (const o of draw) {
            for (let q = o; q && q !== world; q = q.parent) set(q, 'visible', true);
            set(o, 'frustumCulled', false);
            if (o.isInstancedMesh && o.count === 0) set(o, 'count', 1);
          }
          target ??= new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType });
          const previous = renderer.getRenderTarget();
          renderer.setRenderTarget(target);
          renderer.render(world, camera);
          renderer.setRenderTarget(previous);
          for (const o of draw) { for (const m of materials(o)) done.add(m); if (o.geometry) done.add(o.geometry); }
          while (undo.length > mark) { const [o, key, value] = undo.pop(); o[key] = value; }
        }
      }
    } finally {
      for (const l of looks) l(false);
      while (undo.length) { const [o, key, value] = undo.pop(); o[key] = value; }
      for (const t of parked) scene.remove(t);
      renderer.shadowMap.needsUpdate = true;
    }
  }

  return {
    run,
    // a model has arrived: warm it at the next quiet moment
    soon() { pending = true; },
    get pending() { return pending; },
    keep(template) { templates.add(template); pending = true; },
    look(toggle) { looks.push(toggle); },
  };
})();
