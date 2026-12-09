// ================= MESHY FANS =================
// Five rigged Meshy spectators (a hoodie fan, a raincoat fan, an older fan in a cardigan, a nurse in scrubs and a teenager
// with a foam finger), each packed with idle, cheer and "ooh" clips. The crowd swaps a handful of its front-row block
// figures nearest the landing for clones of these, and plays their clips with the crowd's moods. Purely visual: no colliders.
import { GLTFLoader as FanLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const Fans = (() => {
  const SOURCES = [['meshy-fan-a-glb', 1.74], ['meshy-fan-b-glb', 1.66], ['meshy-fan-c-glb', 1.72], ['meshy-fan-d-glb', 1.66], ['meshy-fan-e-glb', 1.6]];
  const kinds = [];
  let loading = null, done = false;

  async function unpack([id, height]) {
    const encoded = document.getElementById(id)?.textContent.trim();
    if (!encoded) return null;
    const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
    const gltf = await new FanLoader().parseAsync(bytes.buffer, '');
    const model = gltf.scene;
    model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    // a person's height with their feet on the ground, whatever units the export used
    const box = new THREE.Box3().setFromObject(model), size = box.getSize(V3());
    model.scale.setScalar(height / Math.max(0.01, size.y));
    box.setFromObject(model);
    model.position.y -= box.min.y;
    const base = new THREE.Group(); base.add(model);
    return { base, clips: Object.fromEntries(gltf.animations.map(clip => [clip.name, clip])) };
  }

  function load() {
    if (loading) return loading;
    loading = (async () => {
      for (const source of SOURCES) {
        try { const kind = await unpack(source); if (kind) kinds.push(kind); }
        catch (error) { console.warn('A Meshy fan is unavailable.', error); }
      }
      done = true;
      return kinds.length > 0;
    })();
    return loading;
  }

  // one fan, to stand on a spectator's spot; `n` picks which of the three (so neighbours differ)
  function make(n) {
    const kind = kinds[n % kinds.length];
    const root = cloneSkinned(kind.base);
    const mixer = new THREE.AnimationMixer(root), actions = {};
    for (const [name, clip] of Object.entries(kind.clips)) {
      const a = mixer.clipAction(clip);
      if (name !== 'idle') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      actions[name] = a;
    }
    // start each idle at a different point, so the row doesn't sway in step
    if (actions.idle) { actions.idle.play(); actions.idle.time = Math.random() * actions.idle.getClip().duration; }
    return { root, mixer, actions, kind: n % kinds.length, playing: 'idle', backAt: 0 };
  }

  function play(fan, name, now) {
    const next = fan.actions[name];
    if (!next) return;
    if (name === fan.playing && name === 'idle') return;
    const prev = fan.actions[fan.playing];
    next.reset().setEffectiveWeight(1).play();
    if (prev && prev !== next) prev.crossFadeTo(next, 0.25, false);
    fan.playing = name;
    fan.backAt = name === 'idle' ? 0 : now + next.getClip().duration + 0.3;
  }

  // unpack them once the page has settled
  (window.requestIdleCallback || setTimeout)(() => load(), { timeout: 5000 });

  return { load, make, play, get ready() { return done && kinds.length > 0; }, get count() { return kinds.length; } };
})();
