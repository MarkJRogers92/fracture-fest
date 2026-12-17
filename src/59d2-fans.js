// ================= MESHY FANS =================
// Five rigged Meshy spectators (a hoodie fan, a raincoat fan, an older fan in a cardigan, a nurse in scrubs and a face-painted
// teenager), each packed with idle, cheer and "ooh" clips. The crowd swaps a handful of its front-row block
// figures nearest the landing for clones of these, and plays their clips with the crowd's moods. Purely visual: no colliders.
import { GLTFLoader as FanLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const Fans = (() => {
  const SOURCES = [['meshy-fan-a-glb', 1.74], ['meshy-fan-b-glb', 1.66], ['meshy-fan-c-glb', 1.72], ['meshy-fan-d-glb', 1.66], ['meshy-fan-e-glb', 1.6]];
  const kinds = [];
  let loading = null, done = false;
  const _fanSphere = new THREE.Sphere(), _fanInv = new THREE.Matrix4(), _fanRay = new THREE.Ray(), _fanHit = new THREE.Vector3();
  function fanRaycast(raycaster, intersects) {
    if (this.material === undefined || !this.boundingSphere || !this.boundingBox) return;
    _fanSphere.copy(this.boundingSphere).applyMatrix4(this.matrixWorld);
    if (!raycaster.ray.intersectsSphere(_fanSphere)) return;
    _fanInv.copy(this.matrixWorld).invert();
    _fanRay.copy(raycaster.ray).applyMatrix4(_fanInv);
    if (!_fanRay.intersectBox(this.boundingBox, _fanHit)) return;
    const pt = _fanHit.clone().applyMatrix4(this.matrixWorld);
    const distance = raycaster.ray.origin.distanceTo(pt);
    if (distance < raycaster.near || distance > raycaster.far) return;
    intersects.push({ distance, point: pt, object: this });
  }

  async function unpack([id, height]) {
    if (!hasModel(id)) return null;
    const gltf = await loadModel(new FanLoader(), id);
    const model = gltf.scene;
    // a person's height with their feet on the ground, whatever units the export used
    const box = new THREE.Box3().setFromObject(model), size = box.getSize(V3());
    const scale = height / Math.max(0.01, size.y);
    model.scale.setScalar(scale);
    box.setFromObject(model);
    model.position.y -= box.min.y;
    const padXZ = 0.32 / scale, padY = 0.28 / scale;
    model.traverse(o => {
      if (!o.isMesh) return;
      o.geometry.computeBoundingBox();
      const bb = o.geometry.boundingBox.clone();
      bb.min.x -= padXZ; bb.max.x += padXZ;
      bb.min.z -= padXZ; bb.max.z += padXZ;
      bb.max.y += padY;
      const bs = new THREE.Sphere();
      bb.getBoundingSphere(bs);
      o.boundingBox = bb; o.boundingSphere = bs;
      o.frustumCulled = true; o.castShadow = false;
      o.raycast = fanRaycast;
    });
    const base = new THREE.Group(); base.add(model);
    // fans are cloned into the front row as the rider lands: warm the original now so the clones draw at once
    Warm.keep(base);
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
    root.traverse(o => {
      if (o.isMesh) { o.frustumCulled = true; o.castShadow = false; o.raycast = fanRaycast; }
    });
    const mixer = new THREE.AnimationMixer(root), actions = {};
    for (const [name, clip] of Object.entries(kind.clips)) {
      const a = mixer.clipAction(clip);
      if (name !== 'idle') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      actions[name] = a;
    }
    // start each idle at a different point, so the row doesn't sway in step
    if (actions.idle) { actions.idle.play(); actions.idle.time = Math.random() * actions.idle.getClip().duration; }
    const head = root.getObjectByName('Head');
    const pose = head?.quaternion.clone();
    return { root, mixer, actions, head, pose, kind: n % kinds.length, playing: 'idle', backAt: 0 };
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

  // Tilt the head inside the actor's existing clip. Restore that clip's
  // authored pose before each sample so seeking never accumulates a turn.
  function gaze(f, pitch, dt) {
    if (f.head) f.head.quaternion.copy(f.pose);
    if (dt) f.mixer.update(dt);
    if (f.head) {
      f.pose.copy(f.head.quaternion);
      f.head.rotateX(pitch);
    }
  }

  // unpack them once the page has settled
  (window.requestIdleCallback || setTimeout)(() => load(), { timeout: 5000 });

  return { load, make, play, gaze, get ready() { return done && kinds.length > 0; }, get count() { return kinds.length; } };
})();
