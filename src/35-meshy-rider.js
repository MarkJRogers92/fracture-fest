import { bindExpressions, faceProfile, perform, speechAt } from './modules/rider-performance.mjs';
import voiceCues from './rider-cues.json';
import voiceLevels from './rider-levels.json';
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
  // Both imported originals and the Tripo cast share the same controls.
  // A single skinned draw plus its outline. The three attribute buffers hold
  // independent bind-space offsets for the upper face, mouth and soft parts.
  const expression = { value: new THREE.Vector4() }; // alarm, wince, KO, blink
  const actingUniform = { value: new THREE.Vector4() };
  const performanceUniforms = {
    ffLipsPose:{value:new THREE.Vector4()}, ffLookPose:{value:new THREE.Vector4()},
    ffDrift:{value:new THREE.Vector4()}, ffBrow:{value:new THREE.Vector4()}
  };
  const faceShape = `
    attribute vec3 ffOpen;
    attribute vec4 ffLips, ffEyes, ffFlex;
    uniform vec4 ffActing, ffLipsPose, ffLookPose, ffDrift, ffBrow;
    vec3 ffAct(vec3 p) {
      p += ffOpen * ffActing.z;
      float lid = p.x < 0. ? ffLookPose.z : ffLookPose.w;
      float brow = p.x < 0. ? ffBrow.x : ffBrow.y;
      float jaw = ffLips.x * ffLipsPose.x;
      p.x += ffLips.y * ffLipsPose.y + sign(p.x) * ffLips.w * ffBrow.z * .005;
      p.y += jaw + ffLips.z * ffLipsPose.z + ffLips.w * ffBrow.z * .006;
      p.z += .19 * jaw + .008 * ffLipsPose.y * ffLips.w;
      p.y += .022*brow*ffEyes.x + lid*ffEyes.z + ffBrow.z*.008*ffEyes.w;
      p.xy += vec2(.007,.005) * ffLookPose.xy * ffEyes.y;
      p.xy += ffDrift.xy * (.033 * ffFlex.x + .008 * ffFlex.y);
      p.y += .013 * ffDrift.z * ffFlex.z + .006 * ffDrift.w * ffFlex.w;
      p.z += .014 * ffDrift.y * ffFlex.x + .005 * ffDrift.z * (ffEyes.w + ffFlex.z)
          + (.010 * ffDrift.w + .012 * ffDrift.y) * ffFlex.w;
      return p;
    }`;
  const faceColor = `
    uniform vec4 ffExpression, ffFeatures, ffLipsPose, ffLookPose, ffBrow;
    uniform vec4 ffMouth, ffEyeLeft, ffEyeRight, ffSlope, ffSkin;
    varying vec3 vFFBind;
    // Ned's goggles are opaque. Both irises move across the existing lenses.
    void ffGlasses(vec3 p, float aa, inout vec3 c, inout float gloss) {
      vec2 eye = p.xy - (p.x < 0. ? ffEyeLeft.xy : ffEyeRight.xy);
      if (p.z < .122 || abs(eye.x) > .044 || abs(eye.y) > .039) return;
      float shut = p.x < 0. ? ffLookPose.z : ffLookPose.w;
      vec2 lid = eye / vec2(.036, .028 + .004*ffExpression.x);
      float outline = length(lid);
      float mask = 1.-smoothstep(.87,1.04,outline);
      vec2 q = (eye + vec2(.003*sign(p.x),.001) - vec2(.013,.009)*ffLookPose.xy) / (.017-.003*ffExpression.x);
      float r = length(q), edge = aa/.017;
      float streak = sin(atan(q.y,q.x)*23.+r*6.);
      vec3 iris = mix(vec3(.075,.30,.32),vec3(.008,.027,.046),smoothstep(.55,.91,r));
      iris *= 1.+.14*streak-.25*q.y;
      iris *= smoothstep(.43-edge,.5+edge,r);
      vec3 white = vec3(.91,.90,.82) * (1.-.33*outline*outline-.18*lid.y);
      vec3 color = mix(iris, white, smoothstep(.94-edge,1.+edge,r));
      color += vec3(.98)*(1.-smoothstep(.13,.21+edge,length(q-vec2(-.28,.33))));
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
      if (ffFeatures.w < 0.) {
        // Keep the sculpted asymmetric features, building the lid directly in
        // each eye's frame. The two tinted pairs of glasses keep their glass.
        if (ffFeatures.w == -2.) ffGlasses(p,aa,c,gloss);
        else if (ffSkin.w > .5 && p.z > ffSlope.w && max(ffLookPose.z,ffLookPose.w)>.01) {
          vec4 socket = p.x < 0. ? ffEyeLeft : ffEyeRight;
          vec2 eye = p.xy - socket.xy;
          eye.y -= eye.x * (p.x < 0. ? ffSlope.x : ffSlope.y);
          eye /= socket.zw;
          float shut = p.x < 0. ? ffLookPose.z : ffLookPose.w;
          float lid = smoothstep(1.07-shut*1.18,1.23-shut*1.18,abs(eye.y+.12-.17*eye.x*eye.x));
          float seam = 1.-smoothstep(.06,.21+aa*28.,abs(eye.y+.12-.17*eye.x*eye.x));
          float mask = (1.-smoothstep(.8,1.16,length(eye)))*smoothstep(.03,.18,shut);
          vec3 tint = ffSkin.rgb*(.94-.13*eye.y)*(1.-.78*seam*smoothstep(.64,.98,shut));
          if (socket.w>.008) c=mix(c,tint,mask*lid);
        }
        // Shaggy's painted grin includes both the gap and the teeth. Tuck
        // the teeth behind the lips on M/B/P and reveal the dark space
        // below the upper teeth as the jaw opens, keeping his crooked smile.
        if (ffFeatures.w == -5.) {
          vec2 m = p.xy-ffMouth.xy;
          if (p.z < ffFeatures.z || abs(m.x) > .067 || abs(m.y) > .031) return;
          m.y -= ffSlope.z*m.x;
          m /= ffMouth.zw;
          m.y -= 1.1*m.x*m.x;
          float open = ffBrow.w, edge = aa/ffMouth.w;
          float purse = smoothstep(.35,.95,ffLipsPose.y);
          float seal = max(purse,1.-smoothstep(.025,.23,open));
          float lip = 1.-smoothstep(.65,1.03,length(vec2(m.x,m.y*.95)));
          float seam = 1.-smoothstep(.03,.115+edge,abs(m.y));
          c = mix(c,ffSkin.rgb*(.95-.74*seam),seal*lip);
          float gape = smoothstep(.33,.82,open);
          vec2 gap = vec2(m.x/.79,(m.y+.49)/(.23+.30*gape));
          gap = mix(gap,m/vec2(.45,.49+.61*open),purse);
          float mask = 1.-smoothstep(.84-edge,1.+edge,length(vec2(gap.x*gap.x,gap.y)));
          float tongue = 1.-smoothstep(.53,.96,length(vec2(gap.x*1.46,gap.y+1.19)));
          c = mix(c,mix(vec3(.033,.005,.008),vec3(.42,.054,.064),tongue),max(gape,purse)*mask);
          return;
        }
        // Split the clenched teeth on closed sculpted mouths. The other
        // riders already have a mouth cavity which moves with the jaw.
        if (ffFeatures.w < -1.5 && p.z>ffFeatures.z && ffBrow.w>.08) {
          vec2 m=p.xy-ffMouth.xy;
          m.y-=ffSlope.z*m.x;
          m/=ffMouth.zw;
          float width=ffFeatures.w == -2. ? .91 : .76;
          float halfGap=.014+ffBrow.w*(ffFeatures.w == -3. ? .75 : .61);
          float line=.04+.12*m.x*m.x+.11*ffLipsPose.z;
          vec2 lip=vec2(m.x/width,(m.y-line)/halfGap);
          float edge=clamp(aa/ffMouth.w,.035,.28);
          float mask=1.-smoothstep(.88-edge,1.+edge,length(vec2(lip.x*lip.x,lip.y)));
          float tongue=1.-smoothstep(.69,.95,length(vec2(lip.x*1.24,lip.y+1.29)));
          vec3 shade=mix(vec3(.038,.006,.01),vec3(.55,.073,.086),tongue);
          float teeth=smoothstep(.44-ffLipsPose.w*.35,.53-ffLipsPose.w*.35,lip.y-.22*lip.x*lip.x);
          shade=mix(shade,vec3(.84,.73,.58),teeth*(1.-smoothstep(.6,.95,abs(lip.x))));
          c=mix(c,shade,mask*smoothstep(.08,.31,ffBrow.w));
        }
        return;
      }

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
  function rigFace(material, patient, id, profile) {
    const features = { value: patient ? new THREE.Vector4(1.589,1.526,.68,1) : new THREE.Vector4(1.581,1.503,1,0) };
    const uniforms = {ffExpression:expression, ffFeatures:features, ffActing:actingUniform, ...performanceUniforms};
    if (profile) {
      const {mouth, eyes, depth}=profile;
      const mask={crew:-2, gram:-3, disco:-4, meshy:-5};
      const colors={meshy:0xd48769,zero:0xc38562,punk:0xd68b72,pops:0xc9815e};
      if (!patient) features.value.set(eyes[1][1],mouth[1],mouth[6],mask[id]??-1);
      const skinColor=new THREE.Color(colors[id]??0);
      uniforms.ffMouth={value:new THREE.Vector4().fromArray(mouth)};
      uniforms.ffEyeLeft={value:new THREE.Vector4().fromArray(eyes[0])};
      uniforms.ffEyeRight={value:new THREE.Vector4().fromArray(eyes[1])};
      uniforms.ffSlope={value:new THREE.Vector4(eyes[0][4],eyes[1][4],mouth[4],depth)};
      uniforms.ffSkin={value:new THREE.Vector4(skinColor.r,skinColor.g,skinColor.b,colors[id]?1:0)};
    }
    const prev = material.onBeforeCompile, key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + '|portrait-v2';
    material.onBeforeCompile = function(sh, renderer) {
      prev.call(this, sh, renderer);
      Object.assign(sh.uniforms,uniforms);
      sh.vertexShader = faceShape + '\nvarying vec3 vFFBind;\n' +
        sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFFBind = position; transformed = ffAct(transformed);');
      sh.fragmentShader = faceColor + '\n' + sh.fragmentShader.replace('#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nffPortrait(diffuseColor.rgb,roughnessFactor);');
    };
    return {features};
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

  function bindModel(root, skinKey) {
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
    const name = SKINS[skinKey].name;
    // Gran's raised collar can pass through the underside of her chin on
    // a head turn. Fold just the shirt vertices back at the neckline.
    if (skinKey==='gram') {
      const spine=mesh.skeleton.bones.indexOf(byName.get('Spine02'));
      const {position,skinIndex,skinWeight}=mesh.geometry.attributes;
      const soft=THREE.MathUtils.smoothstep;
      for (let i=0;i<position.count;i++) {
        if (skinIndex.getX(i)!==spine) continue;
        const x=position.getX(i), y=position.getY(i), z=position.getZ(i);
        const fold=soft(skinWeight.getX(i),.64,.89)*soft(y,1.19,1.31)
          *soft(z,.022,.10)*(1-soft(Math.abs(x),.121,.211));
        if (fold>0) position.setXYZ(i,x,y-.046*fold,z-.065*fold);
      }
    }
    bindExpressions(skinKey,mesh.geometry.attributes.position,(key,weights)=>{
      mesh.geometry.setAttribute(key,new THREE.BufferAttribute(weights,4));
    });
    rigFace(standard, skinKey==='patient', skinKey, faceProfile(skinKey));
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
    Object.assign(shell.material.uniforms, performanceUniforms, {ffActing:actingUniform});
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
  const facialPose = new Float32Array(16), syllable = new Float32Array(4);
  const controls = Object.values(performanceUniforms);
  // The audio source owns the clock and stops. A witness or announcer
  // has no entry in the rider cue sheet and can never move a rider's lips.
  const spoken = () => Banter.speaking || SFX.speaking;
  function sync(studioTime, replayPose) {
    if (!model || !enabled) return;
    const t = studioTime ?? Replay.sim ?? (G.state === 'aim' || G.state === 'title' ? simClock : G.simT);
    const act = actingUniform.value.copy(RiderMotion.acting);
    if (studioTime!=null) act.set(0,0,.32,0);
    if (replayPose) facialPose.set(replayPose);
    else if (!Replay.active || studioTime!=null) {
      const voice = spoken();
      if (voice && settings.volume && AU.ctx?.state==='running') {
        const seconds = (voice.cueOffset ?? 0) + (AU.ctx.currentTime-voice.at)*(voice.rate ?? 1);
        speechAt(voiceCues[voice.key],seconds,syllable,voiceLevels[voice.key]);
      } else syllable.fill(0);
      perform(facialPose,skin,t,currentFace,act,RiderMotion.follow,syllable,settings.motion);
    }
    for(let i=0;i<4;i++) controls[i].value.fromArray(facialPose,i*4);
    const tension = currentFace === 'happy' ? .32 * act.x : 0;
    expression.value.set(currentFace === 'scared' ? 1 : 0, currentFace === 'pain' ? 1 : tension, currentFace === 'ko' ? 1 : 0, Math.max(facialPose[6],facialPose[7]));

    const seated = (skin === 'meshy' || tripoRiders[skin]) && Vehicles.current.id === 'wagon'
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
        bindModel(gltf.scene, id);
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
    load, sync, facialPose,
    get speaking() { return enabled && !!model && (syllable[3]>0 || !!voiceCues[spoken()?.key]); },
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
