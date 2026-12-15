// The imported skin follows the original collision rig, which still drives injuries and X-rays.
import tripoRiders from './tripo-riders.json';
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
  // Both imported faces are painted onto a continuous mesh, with no jaw or
  // eyelid joints. Coordinates here are metres in each GLB's T-pose. The
  // original UVs and the outline follow the displaced brow, cheeks and chin.
  const expression = { value: new THREE.Vector4() }; // alarm, wince, KO, blink
  const actingUniform = { value: new THREE.Vector4() };
  const faceShape = `
    attribute vec3 ffOpen;
    uniform vec4 ffActing;
    uniform vec4 ffExpression;
    uniform vec4 ffFeatures; // eye y, lip y, face width scale, portrait (0/1 originals, -1 painted, -2 glasses)
    vec3 ffAct(vec3 p) {
      p += ffOpen * ffActing.z;
      if (ffFeatures.w < 0. || p.y < 1.39 || p.z < .025 || abs(p.x) > .12) return p;
      float front = smoothstep(.025,.081,p.z) * (1. - smoothstep(.057,.12,abs(p.x)));
      float brow = smoothstep(.008,.026,p.y-ffFeatures.x) * (1. - smoothstep(.038,.074,p.y-ffFeatures.x));
      float inner = 1. - smoothstep(.015,.068,abs(p.x));
      float jaw = (1. - smoothstep(-.012,.017,p.y-ffFeatures.y)) * smoothstep(1.39,1.46,p.y);
      float drop = jaw * dot(ffExpression.xyz, vec3(.024,-.004,.009));
      p.y += front * (brow * (.005+.011*inner) * (ffExpression.x - .58*ffExpression.y) - drop);
      // Follow the gaze with the leading brow and clench the jaw before impact.
      p.y += front * brow * (p.x * .13 * ffActing.w - .006 * ffActing.y);
      p.z += front * (jaw * .005 * ffActing.x - .28 * drop);
      return p;
    }`;
  const faceColor = `
    uniform vec4 ffExpression, ffFeatures;
    varying vec3 vFFBind;
    // Ned's lenses are opaque in the GLB. Draw the eye in bind space on
    // each lens, preserving the original rim and moving with the head.
    void ffGlasses(vec3 p, float aa, inout vec3 c, inout float gloss) {
      vec2 eye = vec2(abs(p.x)-.063, p.y-1.577);
      if (p.z < .122 || abs(eye.x) > .044 || abs(eye.y) > .039) return;
      float shut = max(ffExpression.w, max(ffExpression.z, ffExpression.y*.85));
      vec2 lid = eye / vec2(.036, .028 + .004*ffExpression.x);
      float outline = length(lid);
      float mask = 1.-smoothstep(.87,1.04,outline);
      vec2 q = (eye + vec2(.004,.001)) / .017;
      float r = length(q), edge = aa/.017;
      float streak = sin(atan(q.y,q.x)*23.+r*6.);
      vec3 iris = mix(vec3(.075,.30,.32),vec3(.008,.027,.046),smoothstep(.55,.91,r));
      iris *= 1.+.14*streak-.25*q.y;
      iris *= smoothstep(.43-edge,.5+edge,r);
      vec3 white = vec3(.91,.90,.82) * (1.-.33*outline*outline-.18*lid.y);
      vec3 color = mix(iris, white, smoothstep(.94-edge,1.+edge,r));
      color += vec3(.98)*(1.-smoothstep(.13,.21+edge,length(q-vec2(-.28*sign(p.x),.33))));
      float lash = abs(lid.y+.13-.21*lid.x*lid.x);
      float close = smoothstep(1.-shut,1.1-shut,lash+.06);
      vec3 skin = mix(vec3(.12,.046,.025),vec3(.73,.35,.19),smoothstep(.02,.14,lash));
      c = mix(c, mix(color,skin,close), mask);
      gloss = mix(gloss,.23,mask);
    }
    // Anti-alias on the actual skin. No coplanar decals or floating cards.
    void ffPortrait(inout vec3 c, inout float gloss) {
      vec3 p = vFFBind;
      float aa = clamp(fwidth(p.y)+.4*fwidth(p.x),.0006,.006);
      if (ffFeatures.w == -2.) ffGlasses(p, aa, c, gloss);
      if (ffFeatures.w < 0. || p.y < 1.45 || p.y > 1.67 || p.z < .048 || abs(p.x) > .091) return;
      float patient = ffFeatures.w;
      vec2 eye = (vec2(abs(p.x)-.043,p.y-ffFeatures.x)) / mix(vec2(.028,.022), vec2(.024,.022),patient);
      float socket = 1. - smoothstep(.83,1.18,length(eye));
      float sleep = max(max(ffExpression.y * (p.x<0. ? 1. : .77),ffExpression.z),ffExpression.w);
      // Peach lids, with one curved lash where they meet. Darken the lower lid.
      float arc = eye.y + .16 - .32*eye.x*eye.x;
      float cover = smoothstep(1.14-1.19*sleep,1.23-1.19*sleep,abs(arc)) * smoothstep(.0,.22,sleep);
      vec3 lid = mix(vec3(.56,.29,.206),vec3(.86,.365,.189),patient) * (.9 + .22*eye.y);
      float lash = (1. - smoothstep(.045,.115+aa*31.,abs(arc))) * smoothstep(.66,.91,sleep);
      c = mix(c,mix(lid,vec3(.062,.022,.014),lash),socket*max(cover,lash));
      gloss = mix(gloss,.34,socket*(1.-sleep));
      // Pull the corners in a grimace or drop the jaw into an open yell.
      float pain = ffExpression.y;
      float open = ffExpression.x + ffExpression.z;
      if (open + pain < .001 || p.z < .062) return;
      vec2 m = vec2(p.x/ffFeatures.z,p.y-ffFeatures.y);
      m.y += .003 + .005 * smoothstep(.016,.048,abs(m.x)) * pain;
      vec2 lip = m / mix(vec2(.046,.017),vec2(.047,.009),pain);
      float shape = length(vec2(lip.x*lip.x,lip.y));
      float edge = aa*42.;
      float inside = 1.-smoothstep(.94-edge,1.04+edge,shape);
      float tongue = (1.-smoothstep(.48,.89,length(vec2(lip.x*1.27,lip.y+1.07)))) * open;
      vec3 mouth = mix(vec3(.065,.009,.016),vec3(.71,.077,.105),tongue);
      float teeth = smoothstep(.44-edge,.55+edge,lip.y);
      teeth = mix(teeth,1.-smoothstep(.56,.89,abs(lip.y)),pain);
      teeth *= (1.-smoothstep(.78,.95,abs(lip.x))) * (1.-ffExpression.z);
      mouth = mix(mouth,vec3(.93,.81,.63),teeth);
      c = mix(c,mouth,inside * min(1.,open+pain));
    }`;
  function rigFace(material, patient) {
    const features = { value: patient ? new THREE.Vector4(1.589,1.526,.68,1) : new THREE.Vector4(1.581,1.503,1,0) };
    const prev = material.onBeforeCompile, key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + '|portrait';
    material.onBeforeCompile = function(sh, renderer) {
      prev.call(this, sh, renderer);
      sh.uniforms.ffExpression = expression;
      sh.uniforms.ffActing = actingUniform;
      sh.uniforms.ffFeatures = features;
      sh.vertexShader = faceShape + '\nvarying vec3 vFFBind;\n' +
        sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFFBind = position; transformed = ffAct(transformed);');
      sh.fragmentShader = faceColor + '\n' + sh.fragmentShader.replace('#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nffPortrait(diffuseColor.rgb,roughnessFactor);');
    };
    return features;
  }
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
  // Selectable skinned models. Each binds to the same collision rig; one is shown at a time.
  const SKINS = { meshy: { id: 'meshy-rider-glb', name: 'Shaggy rider' }, patient: { id: 'meshy-patient-glb', name: 'Patient rider' } };
  for (const [key, info] of Object.entries(tripoRiders)) SKINS[key] = { id: `tripo-${key}-glb`, name: info.name + ' rider' };
  const loaded = {}, loads = {};
  let model, mesh, shell, bindings, standard, ghost, skin = 'meshy';
  let enabled = true, xray = false;
  const proxyLayers = new WeakMap();

  // These skins end at the wrist. Bend the distal hand vertices in bind
  // space once, around a virtual knuckle, leaving the wrist untouched.
  // The outline shares this geometry. No extra joints or per-frame skinning.
  function relaxFingers(hand, correction) {
    const {position,normal,skinIndex,skinWeight} = mesh.geometry.attributes;
    const index = mesh.skeleton.bones.indexOf(hand);
    // Save the displacement back to the open bind pose. Only vertices
    // dominated by the hand participate, and the outline uses the same delta.
    if (!mesh.geometry.attributes.ffOpen) mesh.geometry.setAttribute('ffOpen', new THREE.BufferAttribute(new Float32Array(position.count * 3), 3));
    const open = mesh.geometry.attributes.ffOpen;
    const inv = correction.clone().invert();
    const along = V3(0,-1,0).applyQuaternion(inv), inward = V3(0,0,-1).applyQuaternion(inv);
    const axis = V3().crossVectors(along,inward);
    const wrist = hand.getWorldPosition(V3()), local = mesh.matrixWorld.clone().invert();
    const p = V3(), n = V3();
    for (let i=0; i<position.count; i++) {
      if (skinIndex.getX(i) !== index || skinWeight.getX(i) < .5) continue;
      p.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld).sub(wrist);
      const d = p.dot(along) - .079;
      if (d <= 0) continue;
      const radius = .058, angle = Math.min(1.8,d/radius), offset = p.dot(inward);
      const tail = d - angle*radius;
      p.addScaledVector(along,(radius-offset)*Math.sin(angle)+tail*Math.cos(angle)-d);
      p.addScaledVector(inward,(radius-offset)*(1-Math.cos(angle))+tail*Math.sin(angle));
      p.add(wrist).applyMatrix4(local);
      open.setXYZ(i, position.getX(i) - p.x, position.getY(i) - p.y, position.getZ(i) - p.z);
      position.setXYZ(i,p.x,p.y,p.z);
      n.fromBufferAttribute(normal,i).transformDirection(mesh.matrixWorld).applyAxisAngle(axis,angle).transformDirection(local);
      normal.setXYZ(i,n.x,n.y,n.z);
    }
  }

  function bindModel(root, name) {
    root.updateMatrixWorld(true);
    mesh = undefined;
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
        if (part.startsWith('forearm')) relaxFingers(byName.get(name), correction);
        restRotation.premultiply(correction);
      }
      return { bone, part, offset: anchor.sub(PARTS[part].bind), restRotation };
    });
    standard = Look.rim(mesh.material, { strength: 0.3 });
    // Only the original two UV layouts match the animated portrait shader.
    const portrait = name === SKINS.meshy.name || name === SKINS.patient.name;
    const features = rigFace(standard, name === SKINS.patient.name);
    if (!portrait) features.value.w = name === SKINS.crew.name ? -2 : -1;
    CrashKit.bind(mesh, bindings);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    model = root;
    model.name = name;

    ghost = xrayMat.clone();
    ghost.uniforms.uWidth = { value: 0 };
    ghost.vertexShader = skinnedVertex;
    shell = mesh.clone(false);
    shell.name = `${name} outline`;
    shell.material = outlineMat.clone();
    shell.material.uniforms.uWidth = { value: 0.003 };
    shell.material.uniforms.ffExpression = expression;
    shell.material.uniforms.ffFeatures = features;
    shell.material.uniforms.ffActing = actingUniform;
    shell.material.vertexShader = faceShape + skinnedVertex.replace('transformed +=', 'transformed = ffAct(transformed); transformed +=');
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
    const on = enabled && Boolean(model);
    if (model) {
      model.visible = enabled;
      mesh.material = xray ? ghost : standard;
      mesh.castShadow = !xray;
      shell.visible = !xray;
    }
    for (const part of ORDER) for (const node of RV[part].flesh) hideProxy(node, on);
    for (const node of outlines) hideProxy(node, on);
  }

  // Tuck the high-tops inside the wagon. Use the rendered seat distance so
  // recorded poses blend out on ejection just as they do during live play.
  const tuck = {
    shinL: [V3(.14,.62,.015), qE(-.46,0,0)], shinR: [V3(-.14,.62,.015), qE(-.46,0,0)],
    footL: [V3(.10,.32,.16), qE(-.08,0,0)], footR: [V3(-.10,.32,.16), qE(-.08,0,0)],
  };
  const seatPoint = V3(), seatRotation = new THREE.Quaternion();
  function sync() {
    if (!model || !enabled) return;
    const t = Replay.sim ?? (G.state === 'aim' || G.state === 'title' ? simClock : G.simT);
    const act = actingUniform.value.copy(RiderMotion.acting);
    const blink = settings.motion || currentFace !== 'happy' ? 0 : Math.max(0,1-Math.abs(t%3.7-3.5)*14);
    const tension = currentFace === 'happy' ? .32 * act.x : 0;
    expression.value.set(currentFace === 'scared' ? 1 : 0, currentFace === 'pain' ? 1 : tension, currentFace === 'ko' ? 1 : 0, Math.max(blink, act.y));
    const seated = tripoRiders[skin] && Vehicles.current.id === 'wagon'
      ? 1 - THREE.MathUtils.smoothstep(seatPoint.copy(RIDER_IN_CART).applyQuaternion(cartGroup.quaternion)
          .add(cartGroup.position).distanceTo(RV.pelvis.g.position), .025, .25) : 0;
    for (const entry of bindings) {
      const { part, bone, offset, restRotation } = entry;
      const joint = RV[part].g;
      const parent = bone.parent;
      targetPosition.copy(offset).applyQuaternion(joint.quaternion).add(joint.position);
      targetRotation.copy(joint.quaternion).multiply(restRotation);
      if (seated && tuck[part]) {
        const [point, rotation] = tuck[part];
        targetPosition.lerp(seatPoint.copy(point).applyQuaternion(cartGroup.quaternion).add(cartGroup.position), seated);
        targetRotation.slerp(seatRotation.copy(cartGroup.quaternion).multiply(rotation).multiply(restRotation), seated);
      }
      bone.position.copy(parent.worldToLocal(targetPosition));
      bone.quaternion.copy(parent.getWorldQuaternion(parentRotation).invert().multiply(targetRotation));
      if (part === 'head') bone.scale.setScalar(Mutators.headScale());
      bone.updateMatrix();
    }
    model.updateMatrixWorld(true);
    // Newly-created impact decals also belong to the classic proxy.
    for (const decal of decals) hideProxy(decal, true);
  }

  // show one loaded skin, hide the others
  function show(id) {
    for (const [key, entry] of Object.entries(loaded)) if (key !== id) entry.model.visible = false;
    ({ model, mesh, shell, bindings, standard, ghost } = loaded[id] ?? { model: undefined });
    skin = id;
    updateVisibility(); sync();
  }
  function load(id = 'meshy') {
    if (!SKINS[id]) id = 'meshy';
    loads[id] ??= (async () => {
      if (!hasModel(SKINS[id].id)) return false;
      try {
        const gltf = await loadModel(new GLTFLoader(), SKINS[id].id);
        bindModel(gltf.scene, SKINS[id].name);
        loaded[id] = { model, mesh, shell, bindings, standard, ghost };
        _ray.layers.enable(1);
        return true;
      } catch (error) {
        if (model && !Object.values(loaded).some(entry => entry.model === model)) model.removeFromParent();
        console.warn(`${SKINS[id].name} unavailable.`, error);
        return false;
      }
    })();
    // a skin that finishes loading after you picked another must not take over
    const request = loads[id];
    return request.then(ok => {
      // A temporary fetch failure should be retryable from the lineup.
      if (!ok && loads[id] === request) delete loads[id];
      show(loaded[wanted] ? wanted : null);
      return ok;
    });
  }
  let wanted = 'meshy';

  return {
    load, sync,
    get figure() { return model; },
    get available() { return Boolean(model); },
    get skin() { return model ? skin : null; },
    has: id => Boolean(SKINS[id] && hasModel(SKINS[id].id)),
    use(id) { wanted = id; return load(id); },
    get active() { return Boolean(model) && enabled; },
    enable(next) { enabled = next; updateVisibility(); sync(); },
    setXray(next) { xray = next; updateVisibility(); },
    // the Wardrobe's x-ray film: every loaded figure's x-ray shell takes the rim colour
    setXrayColor(color) { for (const entry of Object.values(loaded)) entry.ghost?.uniforms.uColor.value.copy(color); },
  };
})();
