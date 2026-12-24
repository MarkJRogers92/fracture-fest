// ================= WARM-UP =================
// A material's shader is built, and its textures and shapes uploaded, the first time it is drawn. Much of a crash
// stays hidden until the crash: the X-ray skeleton, impact debris, the words over the crash, the fans who step into
// the front row near the landing. Their first frame used to stall for 30-100 ms at the most dramatic moment of the
// first run on a course.
// Warm-up draws those hidden things once, off screen, a few at a time while the game is idle (the title, aiming,
// the report), so the cost is spread over quiet frames instead of landing on the crash or on the loading screen.
// It remembers what it has drawn, so it only draws what is new: a course's first visit, or a model that has just
// finished loading. What is already in view is left alone: it loads as it always has.
const Warm = (() => {
  const LAYER = 31;                // only the batch being warmed, and the lights, are drawn on this layer
  let done = new WeakSet(), signature = '', target = null, pending = false, eye = null;
  const templates = new Set();     // kept out of the scene and cloned in later (the fans)
  const looks = [];                // switches that swap materials, warmed both ways (the X-ray)
  const drawable = o => o.isMesh || o.isPoints || o.isLine || o.isSprite;
  // Most objects carry a single material: read it directly instead of building arrays for every object on every walk.
  const someMaterial = (o, test) => {
    const m = o.material;
    if (Array.isArray(m)) { for (const x of m) if (x && test(x)) return true; return false; }
    return !!m && test(m);
  };
  const eachMaterial = (o, fn) => {
    const m = o.material;
    if (Array.isArray(m)) { for (const x of m) if (x) fn(x); } else if (m) fn(m);
  };
  const notDone = m => !done.has(m);
  const markDone = m => { done.add(m); };
  const fresh = o => someMaterial(o, notDone) || (o.geometry && !done.has(o.geometry));

  // Shaders depend on the lights, fog, environment and shadow setting as well as the material: a change to those
  // rebuilds them all, so the record starts again.
  function lighting(scene) {
    const lights = [];
    scene.traverseVisible(o => { if (o.isLight) lights.push(o.type + (o.castShadow ? '*' : '')); });
    return [renderer.shadowMap.enabled, renderer.shadowMap.type, scene.fog?.type, scene.environment?.mapping, lights.sort().join()].join('|');
  }

  // skip(object): a subtree to leave out (another course's cached set). budget: milliseconds to spend in this call;
  // what is left waits for the next call. Returns true once nothing is left.
  function run(skip = () => false, budget = 8) {
    const start = performance.now();
    const now = lighting(scene);
    if (now !== signature) { done = new WeakSet(); signature = now; }
    const undo = [], parked = [];
    const set = (o, key, value) => { if (o[key] !== value) { undo.push([o, key, o[key]]); o[key] = value; } };
    let left = false, drew = false;
    for (const t of templates) if (!t.parent) { scene.add(t); parked.push(t); }
    try {
      target ??= new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType });
      eye ??= new THREE.PerspectiveCamera();
      eye.copy(camera); eye.layers.set(LAYER);
      for (const on of looks.length ? [true, false] : [false]) {
        // objects whose material the look changes
        const before = new Map(), swapped = new Set();
        // skipped subtrees are never drawn, so leave them out of the snapshot too
        if (on) (function snap(o) {
          if (o !== scene && skip(o)) return;
          if (drawable(o)) before.set(o, o.material);
          for (const c of o.children) snap(c);
        })(scene);
        for (const l of looks) l(on);
        for (const [o, material] of before) if (o.material !== material) swapped.add(o);
        // the overlay (pop-up words over the crash) is drawn without fog or lights, so its shaders are its own
        for (const world of [overlayScene, scene]) {
          const draw = [];
          (function walk(o, hidden) {
            if (o !== world && skip(o)) return;
            hidden ||= !o.visible || parked.includes(o);
            if (drawable(o) && fresh(o) && (hidden || swapped.has(o) || (o.isInstancedMesh && o.count === 0))) draw.push(o);
            for (const c of o.children) walk(c, hidden);
          })(world, false);
          // Warm skinned spectators and responders before the long queue of hidden props.
          const priority = o => o.name === 'wreckage' ? 0 : swapped.has(o) ? 1 : o.isSkinnedMesh ? 2 : o.isInstancedMesh ? 3 : 4;
          // On slow renderers dozens of copies of one prop can fill entire
          // slices. Warm distinct materials first, then the remaining geometry.
          const queued = new Set(), first = [], repeat = [];
          const unqueued = m => !done.has(m) && !queued.has(m), enqueue = m => { queued.add(m); };
          for (const o of draw) {
            const freshMaterial = someMaterial(o, unqueued);
            (freshMaterial || o.isSkinnedMesh || swapped.has(o) ? first : repeat).push(o);
            eachMaterial(o, enqueue);
          }
          first.sort((a,b) => priority(a)-priority(b));
          draw.length = 0;
          draw.push(...first,...repeat);
          const batchSize = 24;
          const lit = [];
          if (draw.length) world.traverse(o => { if (o.isLight) lit.push(o); });
          for (let i = 0; i < draw.length && !left; i += batchSize) {
            // Gathering hidden objects can consume the whole slice on slow devices.
            // Always complete one batch so a busy scene cannot starve the queue.
            if (drew && performance.now() - start > budget) { left = true; break; }
            const batch = draw.slice(i, i + batchSize), mark = undo.length;
            for (const l of lit) set(l.layers, 'mask', l.layers.mask | 1 << LAYER);
            for (const o of batch) {
              for (let q = o; q && q !== world; q = q.parent) set(q, 'visible', true);
              set(o, 'frustumCulled', false);
              set(o.layers, 'mask', o.layers.mask | 1 << LAYER);
              if (o.isInstancedMesh && o.count === 0) set(o, 'count', 1);
            }
            const previous = renderer.getRenderTarget();
            try {
              if (world === overlayScene && renderer.compile) {
                renderer.setRenderTarget(null);
                renderer.compile(world, eye);
              }
              renderer.setRenderTarget(target);
              renderer.render(world, eye);
              drew = true;
            } finally { renderer.setRenderTarget(previous); }
            for (const o of batch) { eachMaterial(o, markDone); if (o.geometry) done.add(o.geometry); }
            while (undo.length > mark) { const [o, key, value] = undo.pop(); o[key] = value; }
          }
          if (left) break;
        }
        if (left) break;
      }
    } finally {
      for (const l of looks) l(false);
      while (undo.length) { const [o, key, value] = undo.pop(); o[key] = value; }
      for (const t of parked) scene.remove(t);
      renderer.shadowMap.needsUpdate = true;
    }
    pending = left;
    return !left;
  }

  // Draw what the camera sees once, off screen, so a cut back to this view finds everything ready.
  function view() {
    const previous = renderer.getRenderTarget();
    target ??= new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType });
    try { renderer.setRenderTarget(target); renderer.render(scene, camera); }
    finally { renderer.setRenderTarget(previous); renderer.shadowMap.needsUpdate = true; }
  }

  return {
    run, view,
    // something new has arrived (a model, a course): warm it at the next quiet moment
    soon() { pending = true; },
    get pending() { return pending; },
    forEachTemplate(fn) { templates.forEach(fn); },
    keep(template) { templates.add(template); pending = true; return () => templates.delete(template); },
    look(toggle) { looks.push(toggle); },
  };
})();
