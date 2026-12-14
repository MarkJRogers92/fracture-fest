// ================= SUDS CITY CAR WASH (fifth course) =================
// A ski-jump in-run off the car wash roof. The cart rides the in-run (rideRamps) and leaves a kicker at
// z = 0. How far you fly picks the landing:
//   short  the concrete apron (hard)
//   middle the foam-cube pit (soft: the Safety Trials checkpoint)
//   long   the wash tunnel, where a conveyor carries the rider through the spinning brushes; ride it out the far end
//          for the Full Service finale
// Beyond the tunnel a customer's freshly washed car waits by the pay booth.
const WASH_TOP = 6, WASH_DECK_START = -32, WASH_RUN_START = -24, WASH_RUN_FLAT = -6, WASH_LIP = 0, WASH_LIP_Y = 2.2;
const WASH_HALF = 2.6;                             // half width of the in-run chute
const WASH_PIT = { z0: 9, z1: 16.5, half: 4.5, top: 0.45 };
const WASH_TUNNEL = { z0: 18.5, z1: 32, half: 2.7 };

const WASH_SURF = {
  deck: { name: 'Jump deck', hard: 1.0, jolt: 1.5 },
  inrun: { name: 'In-run', hard: 0.95, jolt: 3.4 },
  rail: { name: 'Chute rail', hard: 1.1, metal: true, jolt: 1.2 },
  apron: { name: 'Wash apron', hard: 1.02, dust: true },
  foam: { name: 'Foam pit', hard: 0.28, safetyHard: 0.8 },
  cube: { name: 'Foam cube', hard: 0.18, safetyHard: 0.6 },
  pitEdge: { name: 'Pit padding', hard: 0.45, safetyHard: 0.85 },
  brush: { name: 'Wash brush', hard: 0.42, brush: true, cameraPass: true },
  tunnel: { name: 'Tunnel wall', hard: 1.05, metal: true },
  wet: { name: 'Wet floor', hard: 0.96 },
  gantry: { name: 'Gantry beam', hard: 1.15, metal: true },
  sign: { name: 'Car wash sign', hard: 1.0 },
  customer: { name: "Customer's car", hard: 1.0, metal: true, customer: true },
  booth: { name: 'Pay booth', hard: 1.0 },
  vacuum: { name: 'Vacuum post', hard: 1.1, metal: true },
};

function washRunY(z) {
  if (z <= WASH_RUN_START) return WASH_TOP;
  // a quartic with gentle curvature over the brow (f''(0) = 2) so a fast cart stays on the slope; it bends harder at the bottom,
  // where the curve presses the cart into the in-run instead of throwing it off
  if (z <= WASH_RUN_FLAT) { const u = (z - WASH_RUN_START) / (WASH_RUN_FLAT - WASH_RUN_START); return WASH_TOP - (WASH_TOP - 1.2) * (u * u + 2 * u ** 3 - 2 * u ** 4); }
  const k = (Math.min(z, WASH_LIP) - WASH_RUN_FLAT) / (WASH_LIP - WASH_RUN_FLAT);
  return 1.2 + (WASH_LIP_Y - 1.2) * k * k;
}
function washGroundAt(x, z) {
  if (Math.abs(x) <= WASH_HALF + 0.4 && z >= WASH_DECK_START && z <= WASH_LIP) return washRunY(z);
  if (Math.abs(x) <= WASH_PIT.half && z >= WASH_PIT.z0 && z <= WASH_PIT.z1) return WASH_PIT.top;
  return 0;
}

// A single instanced pool for mist, foam left on the rider, and bursts.
// The clock and contact events are sufficient to reproduce any replay frame.
const Suds = (() => {
  const MAX = 320, TINTS = [0xffffff,0xffffff,0xd7f4ff,0xffd9ef,0xfff6c9];
  const matrix = new THREE.Matrix4(), q = new THREE.Quaternion(), scale = V3(), p = V3(), color = new THREE.Color();
  const mist = [], rollers = [], cling = [];
  let mesh = null, events = [], soapUntil = 0, lastTrail = -1, count = 0;
  function init(group, arches) {
    const mat = new THREE.MeshPhysicalMaterial({ color:0xffffff, roughness:.06, transparent:true, opacity:.62,
      depthWrite:false, iridescence:1, iridescenceIOR:1.3, envMapIntensity:1.8, clearcoat:1 });
    mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1), mat, MAX);
    mesh.name = 'wash-foam'; mesh.count = 0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false; mesh.castShadow = false; mesh.renderOrder = 2;
    for (let i=0; i<MAX; i++) mesh.setColorAt(i,color.set(TINTS[i%TINTS.length]));
    group.add(mesh);
    mist.length = rollers.length = cling.length = 0;
    const r = seededRandom('wash-arches');
    for (const a of arches) for (let i=0; i<6; i++) {
      mist.push({ x:a.x + r()*.24-.12, y:a.y, z:a.z + r()*.26-.13, phase:r(), duration:.95+r()*.82,
        drift:.24+r()*.31, size:.021+r()*.04 });
    }
    for (const pr of PROPS) if (pr.surf?.brush) {
      rollers.push({ key:pr.kinematic, pos:pr.pos, mesh:pr.mesh, scale:pr.mesh.scale.clone(), pulse:0 });
    }
    for (let i=0; i<24; i++) {
      const part = ['chest','chest','upperArmL','upperArmR','thighL','thighR'][i%6];
      const width = part==='chest' ? .145 : .064;
      cling.push({part, local:V3((r()-.5)*width*2,(r()-.5)*.26,(r()<.5?-1:1)*width*.8), size:.028+.04*r()});
    }
    group.addEventListener('retire',()=>{
      if (mesh?.parent !== group) return;
      mesh=null; mist.length=rollers.length=cling.length=0; events=[];
    });
    reset();
  }
  function reset() {
    soapUntil=0; lastTrail=-1; events=[];
    if (mesh) mesh.count=0;
    for (const br of rollers) br.mesh.scale.copy(br.scale);
  }
  function burst(at,n,speed,brush=false) {
    if (!mesh || settings.motion || events.length>=224) return;
    let key, best=Infinity;
    if (brush) for (const br of rollers) {
      const distance=br.key==='brush-top' ? Math.abs(at.z-br.pos.z) : Math.hypot(at.x-br.pos.x,at.z-br.pos.z);
      if (distance<best) { best=distance; key=br.key; }
    }
    const r=seededRandom('wash:'+events.length);
    const bubbles=[];
    for (let i=0; i<n; i++) {
      const v=V3(r()*2-1,.3+r()*1.1,r()*2-1).normalize().multiplyScalar((.3+.7*r())*speed);
      bubbles.push({v, size:.031+.078*r(), life:.9+1.3*r()});
    }
    events.push({ t:G.simT, origin:V3().copy(at), bubbles, key });
  }
  function soap(seconds) {
    soapUntil = Math.max(soapUntil,G.simT+seconds);
    if (events.length<224) events.push({t:G.simT, until:soapUntil});
  }
  function bubble(radius) {
    if (count>=MAX || radius<.002) return;
    const k=radius * clamp((p.distanceTo(camera.position)-.6)/2.4,0,1);
    if (k>.002) mesh.setMatrixAt(count++,matrix.compose(p,q,scale.setScalar(k)));
  }
  function draw(t, log=events) {
    if (!mesh || !mesh.parent) return;
    count=0;
    for (const br of rollers) br.pulse=0;
    const light = settings.quality==='performance' || settings.quality==='stable';
    let foam=0;
    if (!settings.motion) {
      for (let i=log.length-1; i>=0; i--) {
        const e=log[i], age=t-e.t;
        if (age<0) continue;
        if (age>3.05) break;
        if (e.until) { foam=Math.max(foam,clamp((e.until-t)*1.6,0,1)); continue; }
        if (e.key && age<.55) {
          const br=rollers.find(b=>b.key===e.key);
          if (br) br.pulse=Math.sin(age*21)*Math.exp(-age*7);
        }
        const drift=-Math.expm1(-1.8*age)/1.8;
        for (let j=0; j<e.bubbles.length; j+=light?2:1) {
          const b=e.bubbles[j];
          if (age>=b.life) continue;
          p.copy(e.origin).addScaledVector(b.v,drift);
          p.y=Math.max(.05,p.y+.20*(age-drift));
          bubble(b.size * Math.min(1, .25+age*5, (b.life-age)*6));
        }
      }
      if (foam) for (const fleck of cling) {
        const node=RV[fleck.part].g;
        p.copy(fleck.local).applyQuaternion(node.quaternion).add(node.position);
        bubble(fleck.size*foam);
      }
      for (let i=0; i<mist.length; i+=light?2:1) {
        const a=mist[i], phase=(t/a.duration+a.phase)%1;
        p.set(a.x*(1-a.drift*phase),a.y*(1-phase*phase),a.z+.1*Math.sin(phase*7+i));
        bubble(a.size*Math.sin(Math.PI*phase));
      }
    }
    for (const br of rollers) {
      const scale=br.mesh.scale.copy(br.scale), squash=1-.16*br.pulse;
      if (br.key==='brush-top') scale.y*=squash;
      else scale.x*=squash;
      scale.z*=squash;
    }
    mesh.count=count;
    if (count) mesh.instanceMatrix.needsUpdate=true;
    CarWash.wave(settings.motion ? 0 : t);
  }
  function update() {
    const live=['rolling','ragdoll','settle'].includes(G.state);
    if (live && !settings.motion && G.simT<soapUntil && G.simT-lastTrail>.055) {
      lastTrail=G.simT;
      burst(RV.chest.g.position,2,.92);
    }
    draw(live ? G.simT : simClock);
  }
  return {init,reset,burst,soap,update,draw,get events(){return events;}};
})();

// Brush spin, soap fizz and the customer's reaction. The course descriptor wires it into the run.
const CarWash = (() => {
  const brushes = [];        // { key, axis: 'y' | 'x', speed }
  let honk = -Infinity, fizz = -Infinity, scrubT = -Infinity;
  const _q = new THREE.Quaternion(), _axis = new THREE.Vector3();
  function register(key, axis, speed) { if (!brushes.some(b => b.key === key)) brushes.push({ key, axis, speed }); }
  // the finale: once the rider is on the tunnel floor a conveyor drags them toward the exit, and riding it out the
  // far end pays Full Service, more for every brush that scrubbed them on the way
  const CONVEYOR = 3.2, FINALE_BASE = 1200, FINALE_PER_SCRUB = 650, FINALE_MAX_SCRUBS = 6;
  let wash = { entered: false, done: false, scrubs: 0 };
  function reset() { honk = -Infinity; fizz = -Infinity; scrubT = -Infinity; wash = { entered: false, done: false, scrubs: 0 }; Suds.reset(); }
  const inTunnel = t => Math.abs(t.x) < WASH_TUNNEL.half - 0.1 && t.z > WASH_TUNNEL.z0 + 0.4 && t.z < WASH_TUNNEL.z1 + 0.6 && t.y < 1.5;
  function convey(b, h) {
    const t = b.translation();
    if (!inTunnel(t)) return false;
    const v = b.linvel(), dv = Math.max(0, CONVEYOR - v.z) * Math.min(1, 4 * h);
    if (dv > 0) b.applyImpulse({ x: 0, y: 0, z: dv * b.mass() }, true);
    return true;
  }
  function finale() {
    wash.done = true;
    const scrubs = Math.min(FINALE_MAX_SCRUBS, wash.scrubs), mult = comboMult();
    const pts = Math.round((FINALE_BASE + FINALE_PER_SCRUB * scrubs) * mult * hypeMult());
    RUN.score += pts; RUN.chain += 1; RUN.comboT = 1.8; RUN.fullService = scrubs;
    const detail = scrubs ? `${scrubs} scrub${scrubs > 1 ? 's' : ''} · rinse & dry` : 'rinse & dry';
    HUD.card('FULL SERVICE', detail, '#6fe3ff', pts, mult);
    HUD.pop('FULL SERVICE', detail);
    const c = RB.chest.translation();
    spawnText(V3(c.x, c.y + 0.8, c.z), 'FULL SERVICE!', detail, '#6fe3ff', true);
    Suds.burst(V3(c.x, c.y + 0.4, c.z), 40, 2.4);
    if (AU.ctx) { AU.tone('triangle', 660, 990, 0.12, 0.25); AU.tone('triangle', 880, 1320, 0.1, 0.3, 0.12); AU.tone('triangle', 1175, 1760, 0.08, 0.35, 0.24); }
  }
  // spin is a pure function of sim time, so replays and ghosts see the same brushes
  function step(h = 1 / 120) {
    if (G.state === 'ragdoll' && RUN && !Replay.active) {
      let riding = false;
      for (const b of Object.values(RB)) riding = convey(b, h) || riding;
      if (cartBody) convey(cartBody, h);
      if (riding) wash.entered = true;
      const c = RB.chest.translation();
      if (wash.entered && !wash.done && !isSafety() && c.z > WASH_TUNNEL.z1 + 0.4 && Math.abs(c.x) < 4) finale();
    }
    for (const br of brushes) {
      const p = propBodies.find(b => b.kinematic === br.key);
      if (!p) continue;
      _q.setFromAxisAngle(br.axis === 'x' ? _axis.set(1, 0, 0) : _axis.set(0, 1, 0), (G.simT * br.speed) % (Math.PI * 2));
      p.b.setNextKinematicRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w });
    }
  }
  function hit(surf, speed, point) {
    // every brush contact counts toward Full Service; the words and the burst are rate-limited separately
    if (surf.brush && speed > 0.6 && G.simT - scrubT > 0.35) { scrubT = G.simT; wash.scrubs++; Suds.soap(3); }
    if (surf.brush && G.simT - fizz > 0.5 && speed > 1.2) {
      fizz = G.simT;
      if (point) Suds.burst(point, Math.min(32, 12 + Math.round(speed * 2)), 1.4 + Math.min(1.5, speed*.14), true);
      if (AU.ctx) { AU.burst('bandpass', 2600, 0.7, 0.35, 0.22); AU.burst('highpass', 5200, 0.5, 0.2, 0.3); }
      if (point && !Replay.active) spawnText(point.clone().setY(point.y + 0.5), pick(['SCRUB!', 'SWOOSH!', 'FWAP!']), 'full-service wash', '#6fe3ff', true);
    } else if ((surf === WASH_SURF.foam || surf === WASH_SURF.cube) && speed > 3 && point && G.simT - fizz > 0.35) {
      fizz = G.simT; Suds.burst(point, Math.min(30, Math.round(speed * 3)), 1 + speed * 0.12);
    } else if (surf.customer && G.simT - honk > 1.5 && speed > 1.5) {
      honk = G.simT;
      if (AU.ctx) { AU.tone('square', 392, 388, 0.08, 0.35); AU.tone('square', 494, 490, 0.06, 0.35, 0.18); }
      if (point && !Replay.active) spawnText(point.clone().setY(point.y + 0.6), 'MY CAR!', 'it was just washed', '#ffd23f', true);
    }
  }
  let tube = null;
  function tubeMan(segs) { tube = segs; }
  function wave(t) {
    if (!tube) return;
    tube.forEach((seg, i) => {
      seg.rotation.z = Math.sin(t * 3.1 - i * 0.7) * (0.08 + i * 0.05);
      seg.rotation.x = Math.sin(t * 2.3 - i * 0.9 + 1) * (0.05 + i * 0.03);
      for (const arm of seg.userData.arms || []) arm.rotation.x = Math.sin(t * 5.2 + arm.position.x * 3) * 0.6;
    });
  }
  return { register, reset, step, hit, tubeMan, wave, get wash() { return wash; } };
})();

function buildCarWash() {
  const art = washGraphics(), panel = art.panel;
  const ink = std(0x122352, .50, .12), ice = std(0x71ffff, .36, .1, { emissive: 0x2af5fb, emissiveIntensity: .98 });
  const rose = std(0xff5492, .36, .1, { emissive: 0xff226a, emissiveIntensity: 1.1 });
  const conc = std(0xc9c5bc, 0.92, 0, { map: TX.concrete, bumpMap: TX.concreteBump, bumpScale: 0.8 });
  const apronMat = std(0xa5adc0, .94, .03, { map: TX.concrete, bumpMap: TX.concreteBump, bumpScale: .4, roughnessMap: TX.concreteBump });
  const wetMat = phys(0x5d6872, { roughness: 0.18, metalness: 0.1, clearcoat: 0.8, clearcoatRoughness: 0.15, envMapIntensity: 1.3 });

  const steel = std(0xc8ced6, 0.35, 0.9), blue = std(0x1268ce, 0.45, 0.15, { emissive: 0x1356ae, emissiveIntensity: .4 }), pink = std(0xf33a84, 0.5, 0.05, { emissive: 0xe82977, emissiveIntensity: .44 }), yellow = std(0xffd23f, 0.5);
  const white = std(0xf6f7f8, 0.55), foamA = std(0xffffff, 0.95), foamB = std(0x9fe3ff, 0.9), foamC = std(0xffb3dc, 0.9);
  const box = (x, y, z, w, h, d, mat, options) => addStatic(xf(propBox(w, h, d), x, y, z), mat, options);
  const trim = (x, y, z, w, h, d, mat) => addStatic(xf(new THREE.BoxGeometry(w, h, d), x, y, z), mat, { cast: false });
  const onFloor = (x, y, z, w, d, mat) =>
    addStatic(xf(new THREE.PlaneGeometry(w, d), x, y, z, -Math.PI / 2, 0, Math.PI), mat, { cast: false });

  // ---- ground: apron, lot and surroundings ----
  box(0, -0.5, 18, 80, 1, 110, apronMat, { uv: 0.18, cast: false });
  staticBox(0, -0.5, 18, 40, 0.5, 55, WASH_SURF.apron);
  for (let z = 2; z <= 8; z += 2) addStatic(xf(new THREE.PlaneGeometry(0.14, 1.2), 0, 0.006, z, -Math.PI / 2), yellow, { cast: false });

  // ---- the jump tower: deck, in-run and kicker ----
  const deckLen = WASH_RUN_START - WASH_DECK_START, deckMid = WASH_DECK_START + deckLen / 2;
  // Let the deck meet the first strip of the ramp at -24.4. The collision
  // slab extends under it but the top faces no longer overlap in the camera.
  box(0, WASH_TOP / 2 - .01, deckMid - .2, 6.4, WASH_TOP - .02, deckLen - .4, conc, { uv: 0.4 });
  onFloor(0, WASH_TOP, deckMid - .2, WASH_HALF * 2, deckLen - .4, art.deck);
  staticBox(0, WASH_TOP / 2, deckMid, 3.2, WASH_TOP / 2, deckLen / 2, WASH_SURF.deck);
  // the in-run's top surface is a sampled trimesh, so the art and the collider match exactly
  parkSurface(-WASH_HALF, WASH_HALF, WASH_RUN_START - 0.4, WASH_LIP, 4, 44, (x, z) => washRunY(z), art.run, WASH_SURF.inrun, true);
  // side skirts of the in-run (art only) and a solid core under it
  for (const s of [-1, 1]) {
    const shape = new THREE.Shape(); shape.moveTo(WASH_RUN_START, 0);
    for (let i = 0; i <= 40; i++) { const z = lerp(WASH_RUN_START, WASH_LIP, i / 40); shape.lineTo(z, washRunY(z) - 0.02); }
    shape.lineTo(WASH_LIP, 0); shape.closePath();
    addStatic(xf(new THREE.ExtrudeGeometry(shape, { depth: 0.18, bevelEnabled: false }), s * (WASH_HALF + 0.09) + 0.09, 0, 0, 0, -Math.PI / 2, 0), s > 0 ? blue : pink, { uv: 0.3 });
  }
  staticBox(0, WASH_LIP_Y / 2 - 0.2, WASH_LIP + 0.15, WASH_HALF, WASH_LIP_Y / 2 - 0.2, 0.15, WASH_SURF.inrun);   // kicker face, just past and below the lip so carts leaving it don't clip it
  trim(0, 1.08, .01, WASH_HALF * 2, 2.16, .11, ink);
  panel('marquee', 0, 1.16, .08, 5.1, 1.05, 0);
  for (const s of [-1, 1]) for (const z of [-21, -16, -11]) {
    const h = washRunY(z + 1.5);
    panel('wall', s * (WASH_HALF + .20), h / 2, z, 4.86, h * .82, s * Math.PI / 2);
  }
  // chute rails follow the slope in short segments
  for (let i = 0; i < 12; i++) {
    const z0 = lerp(WASH_RUN_START - 0.4, WASH_LIP, i / 12), z1 = lerp(WASH_RUN_START - 0.4, WASH_LIP, (i + 1) / 12);
    const y0 = washRunY(z0), y1 = washRunY(z1), len = Math.hypot(z1 - z0, y1 - y0), ang = Math.atan2(-(y1 - y0), z1 - z0);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(ang, 0, 0)), rot = { x: q.x, y: q.y, z: q.z, w: q.w };
    for (const s of [-1, 1]) {
      const x = s * (WASH_HALF + 0.06), ym = (y0 + y1) / 2 + 0.55, zm = (z0 + z1) / 2;
      addStatic(xf(propBox(0.1, 0.1, len + 0.02), x, ym + 0.45, zm, ang), s > 0 ? ice : rose, { cast: false });
      addStatic(xf(propBox(0.06, 0.9, 0.06), x, ym, zm, ang), steel);
      staticBox(x, ym, zm, 0.06, 0.55, len / 2, WASH_SURF.rail, rot);
    }
  }
  // deck parapets and start gate
  for (const s of [-1, 1]) { box(s * 3.1, WASH_TOP + 0.55, deckMid, 0.2, 1.1, deckLen, steel); staticBox(s * 3.1, WASH_TOP + 1.2, deckMid, 0.1, 1.2, deckLen / 2, WASH_SURF.rail); }
  box(0, WASH_TOP + 0.55, WASH_DECK_START + 0.1, 6.4, 1.1, 0.2, steel); staticBox(0, WASH_TOP + 0.55, WASH_DECK_START + 0.1, 3.2, 0.55, 0.1, WASH_SURF.rail);
  for (const s of [-1, 1]) {
    const neon = s > 0 ? ice : rose;
    box(s * 2.7, WASH_TOP + 1.6, -26.5, .22, 3.2, .22, ink);
    trim(s * 2.7, WASH_TOP + 1.45, -26.63, .12, 2.82, .05, neon);
    trim(s * 3.1, WASH_TOP + 1.13, deckMid, .23, .06, deckLen, neon);
    panel('wall', s * 2.982, WASH_TOP + .54, deckMid, deckLen - .10, 1.02, -s * Math.PI / 2);
  }
  // The portrait chase camera passes through x=.36, y=8.88 at this gate.
  // Leave the centre open between the cantilevered chevrons.
  for (const s of [-1, 1]) {
    box(s * 2.1, WASH_TOP + 3.2, -26.5, 1.46, .7, .31, ink);
    panel(s > 0 ? 'left' : 'right', s * 2.1, WASH_TOP + 3.2, -26.676, 1.37, .63);
    panel(s > 0 ? 'right' : 'left', s * 2.1, WASH_TOP + 3.2, -26.324, 1.37, .63, 0);
  }
  panel('wall', 0, WASH_TOP + .55, WASH_DECK_START + .22, 5.94, 1.04, 0);
  trim(0, WASH_TOP + 1.13, WASH_DECK_START + .1, 6.28, .056, .22, ice);
  // scaffold legs under the in-run
  for (let z = -21; z <= -4; z += 3) for (const s of [-1, 1]) {
    const h = washRunY(z);
    addStatic(xf(new THREE.CylinderGeometry(0.09, 0.09, h, 8), s * 2.3, h / 2, z), steel);
  }
  // Low skyline behind the launch podium on the course picker.
  for (const s of [-1, 1]) {
    box(s * 11, 4, -43, 20, 8, 10, MAT.cityA, { uv: .15, cast: false });
    box(s * 25, 6, -28, 15, 12, 18, MAT.cityC, { uv: .17, cast: false });
  }

  // ---- foam-cube pit ----
  const pitMid = (WASH_PIT.z0 + WASH_PIT.z1) / 2, pitHalfZ = (WASH_PIT.z1 - WASH_PIT.z0) / 2;
  box(0, WASH_PIT.top / 2, pitMid, WASH_PIT.half * 2, WASH_PIT.top, pitHalfZ * 2, foamB, { cast: false });
  staticBox(0, WASH_PIT.top / 2, pitMid, WASH_PIT.half, WASH_PIT.top / 2, pitHalfZ, WASH_SURF.foam);
  for (const s of [-1, 1]) {
    box(s * (WASH_PIT.half + 0.25), 0.4, pitMid, 0.5, 0.8, pitHalfZ * 2 + 1, pink);
    staticBox(s * (WASH_PIT.half + 0.25), 0.4, pitMid, 0.25, 0.4, pitHalfZ + 0.5, WASH_SURF.pitEdge);
  }
  for (const z of [WASH_PIT.z0 - 0.25, WASH_PIT.z1 + 0.25]) { box(0, 0.3, z, WASH_PIT.half * 2, 0.6, 0.5, pink); staticBox(0, 0.3, z, WASH_PIT.half, 0.3, 0.25, WASH_SURF.pitEdge); }
  const cubeMats = [foamA, foamB, foamC, yellow];
  const cubeGeometry = new RoundedBoxGeometry(1, 1, 1, 1, .14);
  let n = 0;
  for (let x = -3.6; x <= 3.6; x += 1.2) for (let z = WASH_PIT.z0 + 0.7; z <= WASH_PIT.z1 - 0.6; z += 1.5) {
    if ((n++ % 3) === 2) continue;
    const mat = cubeMats[n % cubeMats.length], s = layoutRange(0.5, 0.62);
    const m = propMesh(g => { const cube = new THREE.Mesh(cubeGeometry, mat); cube.scale.setScalar(s); g.add(cube); });
    addProp(m, V3(x + layoutRange(-0.2, 0.2), WASH_PIT.top + s / 2 + 0.01, z + layoutRange(-0.3, 0.3)), layoutRange(0, 6), [{ d: () => RAPIER.ColliderDesc.cuboid(s / 2, s / 2, s / 2), m: 1.2 }], WASH_SURF.cube);
    PROPS[PROPS.length - 1].matClear = true; m.userData.washCube = true;   // in Safety the cubes clear out of the crash mat's footprint
  }
  // Keep the pit sign off the flight path, on the actual padding.
  panel('pit', 0, .31, WASH_PIT.z0 - .525, 3.6, .45);
  for (const s of [-1, 1]) {
    trim(s * 4.75, .807, pitMid, .2, .024, 8.3, ice);
    for (const z of [9.4, 11.6, 13.9, 16.1]) trim(s * 4.75, .40, z, .53, .805, .15, ink);
    for (const i of [0, 1, 2]) trim(s * (2.2 + .8 * i), .30, WASH_PIT.z0 - .51, .42, .34, .04, ice);
  }

  // ---- the wash tunnel: open-topped, with gantry arches, wet floor and spinning brushes ----
  const tLen = WASH_TUNNEL.z1 - WASH_TUNNEL.z0, tMid = (WASH_TUNNEL.z0 + WASH_TUNNEL.z1) / 2, H = 3.3;
  onFloor(0, .016, tMid, WASH_TUNNEL.half * 2, tLen, art.conveyor);
  { const d = RAPIER.ColliderDesc.cuboid(WASH_TUNNEL.half, 0.05, tLen / 2).setTranslation(0, -0.05, tMid).setFriction(0.12); STATIC.push({ desc: d, surf: WASH_SURF.wet }); }
  for (const s of [-1, 1]) {
    const x = s * (WASH_TUNNEL.half + 0.08);
    box(x, H / 2, tMid, .16, H, tLen, ink);
    const light = s > 0 ? ice : rose;
    for (const y of [.24, 2.95]) trim(s * 2.68, y, tMid, .05, .10, tLen - .21, light);
    for (const y of [1.05, 1.28]) trim(s * 2.69, y, tMid, .04, .10, tLen - .24, blue);
    for (let i = 0; i < 4; i++) {
      const z = WASH_TUNNEL.z0 + (i + .5) * tLen / 4;
      panel('wall', s * 2.875, H / 2, z, 3.04, 2.94, s * Math.PI / 2);
    }
    staticBox(x, H / 2, tMid, 0.08, H / 2, tLen / 2, WASH_SURF.tunnel);
  }
  // Keep a clear line past the solid beams. The soft brushes below can fade out instead.
  for (let z = WASH_TUNNEL.z0; z <= WASH_TUNNEL.z1 + 0.01; z += tLen / 4) {
    box(0, H + 0.15, z, WASH_TUNNEL.half * 2 + 0.6, 0.3, 0.35, steel);
    for (const s of [-1, 1]) box(s * (WASH_TUNNEL.half + 0.2), H / 2 + 0.15, z, 0.3, H + 0.3, 0.35, steel);
    for (const s of [-1, 1]) trim(s * 2.655, 1.65, z, .06, 3.23, .18, s > 0 ? ice : rose);
    if (z > WASH_TUNNEL.z0) trim(0, H + .14, z - .185, 5.65, .12, .04, ice);
    staticBox(0, H + 0.15, z, WASH_TUNNEL.half + 0.3, 0.15, 0.17, WASH_SURF.gantry);
  }
  // entrance facade and the big sign
  box(0, H + 1.25, WASH_TUNNEL.z0 - 0.1, 9, 1.9, 0.3, ink);
  staticBox(0, H + 1.25, WASH_TUNNEL.z0 - 0.1, 4.5, 0.95, 0.15, WASH_SURF.sign);
  for (const s of [-1, 1]) {
    // Stop the visible columns under the sign so their faces cannot fight it for depth.
    const height = H + 0.3;
    box(s * 3.6, height / 2, WASH_TUNNEL.z0 - .1, 1.8, height, .3, ink);
    const neon = s > 0 ? ice : rose;
    panel('post', s * 3.6, 1.84, WASH_TUNNEL.z0 - .28, 1.49, 3.41);
    for (const x of [2.77, 4.43]) trim(s * x, 1.82, WASH_TUNNEL.z0 - .315, .09, 3.49, .18, neon);
    box(s * 3.6, .15, WASH_TUNNEL.z0 - .12, 1.79, .30, .52, steel);
    staticBox(s * 3.6, (H + 2.2) / 2, WASH_TUNNEL.z0 - 0.1, 0.9, (H + 2.2) / 2, 0.15, WASH_SURF.sign);
  }
  panel('marquee', 0, H + 1.26, WASH_TUNNEL.z0 - .31, 8.79, 1.68);
  panel('stage', 0, H + 1.22, WASH_TUNNEL.z0 + .088, 8.72, 1.42, 0);
  for (const [dy, light] of [[.36, rose], [2.16, ice]]) trim(0, H + dy, WASH_TUNNEL.z0 - .34, 8.94, .082, .13, light);
  // Four upright rollers share one geometry. Their mounts stay fixed.
  const fabric = std(0xffffff, .75, .03, { vertexColors: true, emissive: 0x301727 });
  const sideRoller = washBrushGeometry(.92, 2.6, false);
  // The first time the chase camera crosses a roller, its vertex-coloured
  // fabric needs a transparent shader. Prepare that variant before launch.
  const faded = fabric.clone();
  faded.transparent = true;
  faded.depthWrite = false;
  courseGroup.addEventListener('retire', Warm.keep(new THREE.Mesh(sideRoller, faded)));
  const brush = (key, x, y, z, axis, radius, height, speed) => {
    const shape = axis === 'x' ? washBrushGeometry(radius, height, true) : sideRoller;
    const m = propMesh(g => g.add(new THREE.Mesh(shape, fabric)));
    const col = axis === 'x'
      ? () => RAPIER.ColliderDesc.cylinder(height / 2, radius).setRotation({ x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 })
      : () => RAPIER.ColliderDesc.cylinder(height / 2, radius);
    addProp(m, V3(x, y, z), 0, [{ d: col, m: 50 }], WASH_SURF.brush, key);
    // a brush the camera would sit inside or look through fades instead of pulling the crash camera in among them
    PROPS[PROPS.length - 1].seeThrough = Math.max(radius, height / 2) + 0.1;
    CarWash.register(key, axis, speed);
    // frame posts that hold each brush
    if (axis === 'y') {
      box(x, H + .08, z, 2.44, .13, .24, steel);
      box(x, H - .19, z, .52, .24, .48, ink);
      trim(x, 2.86, z, .18, .33, .18, steel);
    } else for (const side of [-1, 1]) box(side * 2.48, y, z, .46, .24, .24, steel);
  };
  brush('brush-1L', -1.45, 1.45, 21.5, 'y', 0.92, 2.6, -6.5);   // inner faces sweep toward +z: the brushes pull you through
  brush('brush-1R', 1.45, 1.45, 21.5, 'y', 0.92, 2.6, 6.5);
  brush('brush-top', 0, 1.6, 25.2, 'x', 0.75, 4.6, -5.5);
  brush('brush-2L', -1.45, 1.45, 28.6, 'y', 0.92, 2.6, -7.5);
  brush('brush-2R', 1.45, 1.45, 28.6, 'y', 0.92, 2.6, 7.5);
  // soap arches (art only), each with a spray bar whose nozzles mist bubbles over the floor
  const sprayPoints = [];
  for (const z of [19.6, 26.9]) {
    addStatic(xf(new THREE.TorusGeometry(2.45, 0.06, 6, 24, Math.PI).scale(1, 0.25, 1), 0, H - 0.25, z + 0.35), steel, { cast: false });
    for (let i = 1; i < 8; i++) { const a = (i / 8) * Math.PI; sprayPoints.push(V3(Math.cos(a) * 2.45, H - 0.25 + Math.sin(a) * 2.45 * 0.25 - 0.05, z + 0.35)); }
  }
  for (const z of [19.6, 26.9]) for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI;
    addStatic(xf(blob(rand(0.18, 0.3), 1, 0.25), Math.cos(a) * 2.45, H - 0.2 + Math.sin(a) * 0.25, z + rand(-0.2, 0.2)), i % 2 ? foamA : foamC, { cast: false });
  }

  Suds.init(courseGroup, sprayPoints);

  // ---- exit: drying lane, the customer's car and the pay booth ----
  {
    const cx = 0, cz = 36.5;
    const body = std(0x1f6bd6, 0.18, 0.55);
    box(cx, 0.62, cz, 1.82, 0.62, 4.25, body);
    // Rake both windshields into the roof, leaving the original roof collider.
    const cabin = new THREE.BoxGeometry(1.61, .50, 2.27);
    const glass = cabin.attributes.position;
    for (let i = 0; i < glass.count; i++) if (glass.getY(i) > 0) {
      glass.setX(i, glass.getX(i) * .89); glass.setZ(i, glass.getZ(i) * .68 - .04);
    }
    cabin.computeVertexNormals(); addStatic(xf(cabin, cx, 1.15, cz - .15), MAT.glass);
    box(cx, 1.4, cz - .19, 1.47, .076, 1.60, body);
    for (const s of [-1, 1]) {
      addStatic(xf(new THREE.BoxGeometry(.045, .5, .089), cx + .761 * s, 1.15, cz - .18, 0, 0, .17 * s), body);
      box(cx + .868 * s, .994, cz + .66, .205, .112, .2, body);
      for (const dz of [-.81, .16]) trim(cx + .90 * s, .837, cz + dz, .044, .03, .18, steel);
      trim(cx + .903 * s, .78, cz, .03, .047, 3.82, steel);
      trim(cx + .64 * s, .78, cz - 2.134, .41, .17, .04, rose);
      trim(cx + .64 * s, .78, cz + 2.134, .41, .16, .04, ice);
      trim(cx, .53, cz + 2.14 * s, 1.73, .13, .11, steel);
      trim(cx, .76, cz + 2.15 * s, .41, .19, .04, yellow);
    }
    for (const sx of [-0.78, 0.78]) for (const sz of [-1.3, 1.32]) addStatic(xf(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 18), cx + sx, 0.33, cz + sz, 0, 0, Math.PI / 2), MAT.black);
    for (const sx of [-.91, .91]) for (const sz of [-1.3, 1.32])
      addStatic(xf(new THREE.CylinderGeometry(.19, .19, .045, 10), cx + sx, .33, cz + sz, 0, 0, Math.PI / 2), steel);
    for (const sx of [-.93, .93]) for (const sz of [-1.3, 1.32])
      addStatic(xf(new THREE.CylinderGeometry(.115, .115, .033, 8), cx + sx, .33, cz + sz, 0, 0, Math.PI / 2), ink);
    staticBox(cx, 0.62, cz, 0.9, 0.31, 2.12, WASH_SURF.customer);
    staticBox(cx, 1.15, cz - 0.15, 0.8, 0.25, 1.05, WASH_SURF.customer);
    for (let i = 0; i < 6; i++) addStatic(xf(blob(0.12, 1, 0.2), cx + rand(-0.6, 0.6), 1.42, cz + rand(-1, 0.7)), foamA, { cast: false });   // leftover suds
  }
  box(-5.5, 1.3, 35, 2.2, 2.6, 2.4, white); box(-5.5, 2.75, 35, 2.6, 0.3, 2.8, pink); staticBox(-5.5, 1.3, 35, 1.1, 1.3, 1.2, WASH_SURF.booth);
  trim(-5.5, .19, 35, 2.26, .33, 2.46, ink);
  trim(-5.5, 2.62, 35, 2.64, .06, 2.82, ice);
  for (const d of [-1, 1]) {
    trim(-5.5 + d * 1.133, .82, 35, .07, .093, 2.02, ink);
    panel('cash', -5.5 + d * 1.13, 2.32, 35, 2.0, .46, d * Math.PI / 2);
  }
  panel('cash', -5.5, 2.32, 33.77, 1.98, .46);
  panel('glass', -5.5, 1.45, 33.77, 1.85, 1.16);
  for (const side of [-1, 1]) panel('glass', -5.5 + side * 1.12, 1.45, 35, 1.91, 1.16, side * Math.PI / 2);
  trim(-5.5, .83, 33.66, 1.91, .093, .34, ink);
  for (const x of [-9, 9]) for (const z of [4, 10, 16]) {
    addStatic(xf(new THREE.CylinderGeometry(.14, .18, 1.6, 12), x, .8, z), steel);
    box(x, .87, z, .50, 1.17, .41, x > 0 ? blue : pink);
    trim(x, 1.07, z - .22, .31, .27, .06, ink);
    trim(x, 1.1, z - .26, .21, .04, .03, ice);
    const hose = new THREE.CatmullRomCurve3([[0, 1.6, 0], [.56, 1.68, 0], [.83, .7, .08], [.56, .25, .19], [.28, 1, .15]].map(([dx, y, dz]) => V3(x + Math.sign(x) * dx, y, z + dz)));
    addStatic(new THREE.TubeGeometry(hose, 14, .057, 5), MAT.black);
    staticCyl(x, .8, z, .8, .18, WASH_SURF.vacuum);
    if (z === 4) {
      trim(x, 1.9, z, .078, .67, .078, steel);
      box(x, 2.2, z, 1.54, .54, .12, ink);
      panel('vac', x, 2.2, z - .081, 1.46, .5);
    }
  }
  // perimeter
  for (const s of [-1, 1]) { box(s * 14, 0.5, 12, 0.3, 1, 60, conc); staticBox(s * 14, 0.5, 12, 0.15, 0.5, 30, WASH_SURF.tunnel); }
  box(0, 0.5, 42, 28, 1, 0.3, conc); staticBox(0, 0.5, 42, 14, 0.5, 0.15, WASH_SURF.tunnel);
  // ---- dressing: street, verges, puddles, bunting, a pole sign, storefronts and a tube man ----
  // The road sat only 2 mm below its stripes, at the far end of the run.
  box(0, 0.012, 50, 80, 0.024, 10, MAT.asphalt, { cast: false });
  for (let x = -36; x <= 36; x += 6) addStatic(xf(new THREE.PlaneGeometry(2.6, 0.18), x, 0.04, 50, -Math.PI / 2), yellow, { cast: false });
  for (const s of [-1, 1]) box(s * 19, 0.04, 14, 9.6, 0.08, 64, MAT.grass, { uv: 0.25, cast: false });
  for (const [x, z, r] of [[2.6, 17.3, 1.2], [-2.2, 33.8, 1.5], [3.0, 39.2, 0.9], [-3.4, 6.8, 0.8], [6.2, 12.5, 1.0]])
    addStatic(xf(new THREE.CircleGeometry(r, 28).scale(1, 0.68, 1), x, 0.01, z, -Math.PI / 2), wetMat, { cast: false });
  // painted bays for the vacuums
  for (const sx of [-1, 1]) for (let z = 1; z <= 19; z += 3) addStatic(xf(new THREE.PlaneGeometry(3.4, 0.12), sx * 10.8, 0.012, z, -Math.PI / 2), white, { cast: false });
  // bunting strung between poles and the tunnel facade
  const flagMats = [pink, blue, yellow, white];
  const poleTop = 5.2;
  for (const sx of [-1, 1]) for (const z of [-14, 6]) addStatic(xf(new THREE.CylinderGeometry(0.09, 0.12, poleTop, 10), sx * 11, poleTop / 2, z), steel);
  const bunting = (a, b, sag) => {
    const n = Math.max(8, Math.round(a.distanceTo(b) / 0.75));
    const at = t => a.clone().lerp(b, t).setY(lerp(a.y, b.y, t) - Math.sin(Math.PI * t) * sag);
    const curve = new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map(at));
    addStatic(new THREE.TubeGeometry(curve, 24, 0.018, 4), MAT.black, { cast: false });
    for (let i = 1; i < n; i++) {
      const t = i / n, p0 = at(t), dir = at(t + 0.01).sub(p0).normalize();
      const flag = new THREE.ConeGeometry(0.17, 0.4, 3); flag.scale(1, 1, 0.12); flag.rotateX(Math.PI); flag.translate(0, -0.2, 0);
      flag.rotateY(Math.atan2(dir.x, dir.z) + Math.PI / 2); flag.translate(p0.x, p0.y, p0.z);
      addStatic(flag, flagMats[i % 4], { cast: false });
    }
  };
  for (const sx of [-1, 1]) {
    bunting(V3(sx * 11, poleTop, -14), V3(sx * 11, poleTop, 6), 0.9);
    bunting(V3(sx * 11, poleTop, 6), V3(sx * 4.4, H + 2.1, WASH_TUNNEL.z0 - 0.2), 0.7);
  }
  bunting(V3(-11, poleTop, 6), V3(11, poleTop, 6), 1.3);
  // the tall pole sign the street sees
  {
    const px = -12.5, pz = -5, top = 8.6;
    addStatic(xf(new THREE.CylinderGeometry(0.28, 0.34, top, 14), px, top / 2, pz), steel);
    box(px, top + 1.1, pz, 6.0, 2.9, 0.4, blue);
    box(px, top - 0.45, pz, 6.2, 0.22, 0.5, yellow);
    for (const s of [-1, 1]) panel('pole', px, top + 1.1, pz + s * .23, 5.8, 2.8, s > 0 ? 0 : Math.PI);
    trim(px, top + 2.59, pz, 6.2, .12, .55, ice);
    for (const s of [-1, 1]) trim(px + 2.99 * s, top + 1.08, pz, .14, 2.97, .52, rose);
  }
  // strip-mall fronts with awnings on the near faces of the side blocks
  const awnings = [yellow, blue, pink, white];
  for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) {
    const z = -1 + i * 6.6 + (sx > 0 ? 4 : 0), fx = sx * 22 - sx * 0.05;
    const iShop = (i + (sx > 0 ? 2 : 0)) % 4;
    panel('glass', fx - sx * .28, 1.5, z, 5.1, 2.8, -sx * Math.PI / 2);
    trim(fx - sx * .88, 3.05, z, 1.62, .14, 5.27, awnings[iShop]);
    trim(fx - sx * 1.64, 2.97, z, .12, .26, 5.31, awnings[iShop]);
    panel('shop' + iShop, fx - sx * .15, 3.81, z, 5.26, 1.25, -sx * Math.PI / 2);
    for (const side of [-1, 1]) {
      trim(fx - sx * .22, 1.5, z + 2.59 * side, .24, 2.91, .17, ink);
      trim(fx - sx * .36, .27, z + 1.26 * side, .07, .35, 2.51, awnings[iShop]);
    }
    for (let j = -3; j <= 3; j++) trim(fx - sx * 1.71, 2.96, z + j * .73, .03, .19, .34, ink);
  }
  // an inflatable tube man, waving at traffic
  {
    const tm = new THREE.Group(), mat = std(0xff7a1a, 0.65), face = std(0x161616, 0.6);
    const segs = [];
    let parent = tm;
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Group(); seg.position.y = i ? 0.62 : 0.15;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.66, 12), mat); m.position.y = 0.33; m.castShadow = true; seg.add(m);
      if (i === 3) for (const s of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.1, 8), mat); arm.position.set(s * 0.72, 0.45, 0); arm.rotation.z = s * 1.1; arm.castShadow = true; seg.add(arm); seg.userData.arms = (seg.userData.arms || []).concat(arm); }
      if (i === 5) { for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), face); e.position.set(s * 0.1, 0.45, 0.26); seg.add(e); } const hair = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.32, 7), std(0x2fb7a6, 0.7)); hair.position.y = 0.8; seg.add(hair); }
      parent.add(seg); segs.push(seg); parent = seg;
    }
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.3, 14), MAT.black); base.position.y = 0.15; tm.add(base);
    tm.position.set(9.2, 0, -7.5); tm.rotation.y = -2.6; courseGroup.add(tm);
    CarWash.tubeMan(segs);
  }
  // palms and a strip-mall skyline
  const palm = (x, z, s) => {
    const h = 5 * s;
    addStatic(xf(new THREE.CylinderGeometry(.126 * s, .219 * s, h, 8), x, h / 2, z), MAT.bark);
    // A curved, folded profile reads as a frond against the sunset.
    for (let i = 0; i < 11; i++) {
      const leaf = new THREE.BufferGeometry(), pos = [], ix = [];
      for (let j = 0; j <= 6; j++) {
        const t = j / 6, r = 2.35 * t, w = Math.sin(t * Math.PI) * .45;
        const y = 2.3 * t - (i % 2 ? 2.95 : 1.86) * t * t;
        pos.push(r, y, -w, r, y + .38 * w, 0, r, y, w);
        const b = j * 3;
        if (j) for (const k of [b, b + 1]) ix.push(k - 3, k - 2, k, k, k - 2, k + 1);
      }
      leaf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      leaf.setIndex(ix); leaf.computeVertexNormals();
      addStatic(xf(leaf, x, h, z, 0, i * Math.PI * 2 / 11 + x, 0, s, s, s), fronds, { cast: false });
    }
  };
  const fronds = std(0x40a364, .81, 0, { side: THREE.DoubleSide, emissive: 0x063c36 });
  for (const [x, z, s] of [[-16.5, -6, 1.1], [16.5, -2, 1.0], [-17, 18, 1.2], [17, 24, 1.1], [-16, 38, 1.0], [16.5, 40, 1.2], [-10, -33, 1.42], [11, -33, 1.57], [13.1, -19, 1.3], [-13.2, -18, 1]]) palm(x, z, s);
  for (const [x, z, w, h, d, m] of [[-30, 10, 16, 9, 30, MAT.cityC], [30, 14, 16, 11, 26, MAT.cityA], [0, 62, 40, 14, 12, MAT.cityB], [-40, 50, 18, 22, 14, MAT.cityD], [42, 54, 16, 26, 14, MAT.cityD]]) box(x, h / 2, z, w, h, d, m, { uv: 0.16, cast: false });
}

COURSES.carwash = {
  id: 'carwash', name: 'Suds City Car Wash', start: V3(0, WASH_TOP, -29),
  lip: WASH_LIP, lipName: 'kicker', safetyLaunch: true, huckLift: [2.4, 0.4], bailLift: [0.9, 0.1], huckBack: 3.2, huckForward: 0.4, huckWidth: WASH_HALF * 2, previewTarget: V3(0, 2.4, 10),
  previewYaw: 0.9, previewPitch: 0.38, previewDist: 40, rideRamps: true,
  // inside the tunnel the walls would hide the rider, so look down into it from above and behind
  camera: t => Math.abs(t.x) < WASH_TUNNEL.half + 0.6 && t.z > WASH_TUNNEL.z0 - 1 && t.z < WASH_TUNNEL.z1 + 0.5 && t.y < 2.6 ? { yaw: 2.95, pitch: 1.02, dist: 9 } : null,
  bed: 'amb_carwash',   // brush motors, spray and drains
  build: buildCarWash, groundAt: washGroundAt, step: h => CarWash.step(h),
  reset: () => CarWash.reset(), update: () => Suds.update(), onHit: (surf, speed, point) => CarWash.hit(surf, speed, point),
};
