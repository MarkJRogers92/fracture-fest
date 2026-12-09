// ================= SAFETY MEDIC =================
// A paramedic (a rigged Meshy model, packed with four clips) waits at the far corner of the crash mat in Safety Trials.
// She idles while you line up, turns to watch the landing, and reacts to it: a two-handed cheer for a bullseye,
// a thumbs up on the mat, a shrug for a miss. Purely visual: no collider, no effect on scoring.
import { GLTFLoader as MedicLoader } from 'three/addons/loaders/GLTFLoader.js';

const Medic = (() => {
  const HEIGHT = 1.74, REACT = { bull: 'cheer', mat: 'thumbs', miss: 'shrug' };
  const root = new THREE.Group();
  root.visible = false; scene.add(root);
  let model = null, mixer = null, actions = {}, loading = null, placedFor = null, playing = 'idle', yaw = 0, wantYaw = 0, backAt = 0;

  function load() {
    if (loading) return loading;
    loading = (async () => {
      const encoded = document.getElementById('meshy-medic-glb')?.textContent.trim();
      if (!encoded) return false;
      try {
        const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
        const gltf = await new MedicLoader().parseAsync(bytes.buffer, '');
        model = gltf.scene;
        model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
        // stand her on the ground at a person's height, whatever units the export used
        const box = new THREE.Box3().setFromObject(model), size = box.getSize(V3());
        model.scale.setScalar(HEIGHT / Math.max(0.01, size.y));
        box.setFromObject(model);
        model.position.y -= box.min.y;
        root.add(model);
        mixer = new THREE.AnimationMixer(model);
        for (const clip of gltf.animations) {
          const a = mixer.clipAction(clip);
          if (clip.name !== 'idle') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
          actions[clip.name] = a;
        }
        actions.idle?.play();
        return true;
      } catch (error) {
        console.warn('Medic unavailable.', error);
        model = null;
        return false;
      }
    })();
    return loading;
  }

  function fade(name) {
    const next = actions[name];
    if (!next || name === playing) return;
    const prev = actions[playing];
    next.reset().setEffectiveWeight(1).play();
    prev?.crossFadeTo(next, 0.25, false);
    playing = name;
  }

  // the far corner of the mat, on the side nearer the middle of the stage, facing back up the run. On the plaza
  // the stairs are split by the centre rail, so she watches from the other half, level with the mat.
  const SPOTS = { plaza: mat => [0.62, mat.z + 0.3] };
  function place(mat) {
    const side = mat.x > 0.05 ? -1 : 1;
    const [x, z] = SPOTS[mat.course]?.(mat) ?? [mat.x + side * (SafetyMat.W / 2 + 0.5), mat.z + SafetyMat.L / 2 - 0.2];
    root.position.set(x, groundAt(x, z), z);
    yaw = wantYaw = Math.atan2(mat.x - x, mat.z - 0.8 - z);
    root.rotation.y = yaw;
    fade('idle');
  }

  function react(grade) {
    const name = REACT[grade];
    if (!name || !model || !root.visible) return;
    fade(name);
    backAt = G.simT + (actions[name].getClip().duration || 2) + 0.6;
  }

  function update(dt) {
    const mat = isSafety() ? SafetyMat.current : null;
    if (!mat) { root.visible = false; placedFor = null; return; }
    if (!loading) load();
    if (!model) return;
    if (placedFor !== mat) { placedFor = mat; place(mat); }
    root.visible = true;
    // she watches the rider once they're off the deck, and settles back to idle after a reaction
    if (G.state === 'ragdoll' || G.state === 'rolling') {
      const p = RB.pelvis.translation();
      wantYaw = Math.atan2(p.x - root.position.x, p.z - root.position.z);
    }
    let d = wantYaw - yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    yaw += d * Math.min(1, dt * 5); root.rotation.y = yaw;
    if (playing !== 'idle' && G.simT > backAt) fade('idle');
    if (G.state === 'title' || G.state === 'aim') { if (playing !== 'idle') fade('idle'); }
    mixer.update(dt * (G.timeScale ?? 1));
  }

  // unpack her once the page has settled, so she is ready before the first Safety trial
  (window.requestIdleCallback || setTimeout)(() => load(), { timeout: 4000 });

  return { load, update, react, get loaded() { return !!model; }, get playing() { return playing; }, get visible() { return root.visible; }, root };
})();
