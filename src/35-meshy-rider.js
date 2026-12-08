// The imported skin follows the original collision rig, which still drives injuries and X-rays.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const MeshyRider = (() => {
  const mapped = {
    pelvis: 'Hips', chest: 'Spine02', head: 'Head',
    upperArmL: 'LeftArm', forearmL: 'LeftForeArm',
    upperArmR: 'RightArm', forearmR: 'RightForeArm',
    thighL: 'LeftUpLeg', shinL: 'LeftLeg', footL: 'LeftFoot',
    thighR: 'RightUpLeg', shinR: 'RightLeg', footR: 'RightFoot',
  };
  const links = {
    upperArmL: ['LeftForeArm', 'forearmL'], forearmL: ['LeftHand', null],
    upperArmR: ['RightForeArm', 'forearmR'], forearmR: ['RightHand', null],
    thighL: ['LeftLeg', 'shinL'], shinL: ['LeftFoot', 'footL'],
    thighR: ['RightLeg', 'shinR'], shinR: ['RightFoot', 'footR'],
  };
  // The hip/spine pivots are behind the visible chest. The shoulder pivot sits
  // just inside the collision socket so the sleeve remains attached to the torso.
  const adjustments = {
    pelvis: [0, -0.024, -0.035], chest: [0, 0, -0.037], head: [0, -0.009, -0.045],
    upperArmL: [-0.022, -0.014, -0.018], upperArmR: [0.022, -0.014, -0.018],
    thighL: [-0.016, 0, -0.025], thighR: [0.016, 0, -0.025],
    footL: [0, 0.016, -0.03], footR: [0, 0.016, -0.03],
  };
  const anchorFor = part => (PARTS[part].J || PARTS[part].bind).clone().add(V3(...(adjustments[part] || [])));
  const targetPosition = V3();
  const parentRotation = new THREE.Quaternion();
  const targetRotation = new THREE.Quaternion();
  const skinnedVertex = `
    #include <common>
    #include <skinning_pars_vertex>
    varying vec3 vN; varying vec3 vV;
    uniform float uWidth;
    void main() {
      #include <skinbase_vertex>
      #include <beginnormal_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      transformed += normal * uWidth;
      #include <skinning_vertex>
      vec4 mv = modelViewMatrix * vec4(transformed, 1.);
      vN = normalize(normalMatrix * objectNormal);
      vV = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }`;
  let model, mesh, shell, bindings, standard, ghost, loading;
  let enabled = true, xray = false;
  const proxyLayers = new WeakMap();

  function bindModel(root) {
    root.updateMatrixWorld(true);
    const byName = new Map();
    root.traverse(node => {
      if (node.isBone) byName.set(node.name, node);
      if (node.isSkinnedMesh) mesh = node;
    });
    if (!mesh || ORDER.some(part => !byName.has(mapped[part]))) throw new Error('Rider skeleton is incomplete');
    bindings = ORDER.map(part => {
      const bone = byName.get(mapped[part]);
      const anchor = anchorFor(part);
      const restRotation = bone.getWorldQuaternion(new THREE.Quaternion());
      if (links[part]) {
        const [name, nextPart] = links[part];
        const currentDirection = byName.get(name).getWorldPosition(V3()).sub(bone.getWorldPosition(V3())).normalize();
        const ragdollDirection = nextPart ? anchorFor(nextPart).sub(anchor).normalize() : V3(0, -1, 0);
        const correction = new THREE.Quaternion().setFromUnitVectors(currentDirection, ragdollDirection);
        restRotation.premultiply(correction);
      }
      return { bone, part, offset: anchor.sub(PARTS[part].bind), restRotation };
    });
    standard = mesh.material;
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    model = root;
    model.name = 'Shaggy rider';

    ghost = xrayMat.clone();
    ghost.uniforms.uWidth = { value: 0 };
    ghost.vertexShader = skinnedVertex;
    shell = mesh.clone(false);
    shell.name = 'Shaggy rider outline';
    shell.material = outlineMat.clone();
    shell.material.uniforms.uWidth = { value: 0.003 };
    shell.material.vertexShader = skinnedVertex;
    shell.castShadow = false;
    shell.receiveShadow = false;
    mesh.parent.add(shell);
    scene.add(model);
  }

  function hideProxy(node, hidden) {
    if (!proxyLayers.has(node)) proxyLayers.set(node, node.layers.mask);
    // Keep the proxy available to the impact raycaster and preserve expression visibility.
    if (hidden) node.layers.set(1);
    else node.layers.mask = proxyLayers.get(node);
  }

  function updateVisibility() {
    if (!model) return;
    model.visible = enabled;
    mesh.material = xray ? ghost : standard;
    mesh.castShadow = !xray;
    shell.visible = !xray;
    for (const part of ORDER) for (const node of RV[part].flesh) hideProxy(node, enabled);
    for (const node of outlines) hideProxy(node, enabled);
  }

  function sync() {
    if (!model || !enabled) return;
    for (const entry of bindings) {
      const { part, bone, offset, restRotation } = entry;
      const joint = RV[part].g;
      const parent = bone.parent;
      targetPosition.copy(offset).applyQuaternion(joint.quaternion).add(joint.position);
      targetRotation.copy(joint.quaternion).multiply(restRotation);
      bone.position.copy(parent.worldToLocal(targetPosition));
      bone.quaternion.copy(parent.getWorldQuaternion(parentRotation).invert().multiply(targetRotation));
      if (part === 'head') bone.scale.setScalar(Mutators.headScale());
      bone.updateMatrix();
    }
    model.updateMatrixWorld(true);
    // Newly-created impact decals also belong to the classic proxy.
    for (const decal of decals) hideProxy(decal, true);
  }

  function load() {
    if (loading) return loading;
    loading = (async () => {
      const encoded = document.getElementById('meshy-rider-glb')?.textContent.trim();
      if (!encoded) return false;
      try {
        const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
        const gltf = await new GLTFLoader().parseAsync(bytes.buffer, '');
        bindModel(gltf.scene);
        _ray.layers.enable(1);
        updateVisibility();
        sync();
        return true;
      } catch (error) {
        model?.removeFromParent();
        model = undefined;
        console.warn('Shaggy rider unavailable. Classic rider loaded.', error);
        return false;
      }
    })();
    return loading;
  }

  return {
    load, sync,
    get available() { return Boolean(model); },
    get active() { return Boolean(model) && enabled; },
    enable(next) { enabled = next; updateVisibility(); sync(); },
    setXray(next) { xray = next; updateVisibility(); },
  };
})();
