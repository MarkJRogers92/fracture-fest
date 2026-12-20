// ================= AUDIO (all synthesized) =================
const AU = {
  ctx: null,
  init() {
    if (this.ctx) return;
    const C = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.out = C.createGain(); this.out.gain.value = 0.9;
    this.lp = C.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000;
    const comp = C.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5;
    this.out.connect(this.lp); this.lp.connect(comp); comp.connect(C.destination); this.master = comp;
    // dry bus: voices and crowd skip the slow-motion muffle so a slowed scream stays readable
    this.dry = C.createGain(); this.dry.gain.value = 0.9; this.dry.connect(comp);
    const buf = C.createBuffer(1, C.sampleRate * 2, C.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    const loop = (type, f, q) => { const s = C.createBufferSource(); s.buffer = buf; s.loop = true; const fl = C.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = C.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.out); s.start(); return { g, fl }; };
    this.wind = loop('bandpass', 700, 0.6); this.rattle = loop('bandpass', 2600, 2.5);
  },
  // a copy of the final mix, for recording replay clips with sound
  streamTap() {
    if (!this.ctx || !this.ctx.createMediaStreamDestination) return null;
    if (!this.tap) { this.tap = this.ctx.createMediaStreamDestination(); this.master.connect(this.tap); }
    return this.tap.stream;
  },
  setVolume(v) { if (this.out) this.out.gain.value = v; if (this.dry) this.dry.gain.value = v; },
  env(node, t0, a, peak, dec) { node.gain.setValueAtTime(0.0001, t0); node.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t0 + a); node.gain.exponentialRampToValueAtTime(0.0001, t0 + a + dec); },
  burst(type, f, q, peak, dec, rate = 1) {
    const C = this.ctx, t = C.currentTime, s = C.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = rate;
    const fl = C.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = C.createGain();
    s.connect(fl); fl.connect(g); g.connect(this.out); this.env(g, t, 0.002, peak, dec); s.start(t, Math.random()); s.stop(t + dec + 0.05);
  },
  tone(type, f0, f1, peak, dec, delay = 0) {
    const C = this.ctx, t = C.currentTime + delay, o = C.createOscillator(), g = C.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dec);
    o.connect(g); g.connect(this.out); this.env(g, t, 0.004, peak, dec); o.start(t); o.stop(t + dec + 0.05);
  },
  thud(v) { if (!this.ctx) return; const k = clamp(v / 10, 0.05, 1); this.burst('lowpass', 160 + v * 35, 0.8, 0.9 * k, 0.16 + k * 0.1); this.tone('sine', 120 + v * 6, 42, 0.7 * k, 0.16); },
  crack(v) { if (!this.ctx) return; const k = clamp(v / 12, 0.4, 1); this.burst('highpass', 2200, 0.7, 0.9 * k, 0.05); this.tone('square', 2400, 300, 0.12 * k, 0.03); setTimeout(() => this.ctx && this.burst('bandpass', 3800, 3, 0.6 * k, 0.04), 28); this.tone('sine', 90, 40, 0.6 * k, 0.2); },
  clang(v) { if (!this.ctx) return; const k = clamp(v / 10, 0.1, 1); for (const f of [610, 935, 1490, 2210]) this.tone('triangle', f * rand(0.97, 1.03), f * 0.98, 0.09 * k, 0.6 + Math.random() * 0.3); },
  plastic(v) { if (!this.ctx) return; const k = clamp(v / 8, 0.1, 1); this.burst('bandpass', 900, 2, 0.5 * k, 0.08); this.tone('triangle', 320, 180, 0.15 * k, 0.08); },
  whoosh() { if (!this.ctx) return; this.burst('bandpass', 500, 0.8, 0.35, 0.5, 0.6); },
  slowmo() { if (!this.ctx) return; this.tone('sine', 220, 50, 0.3, 0.7); this.burst('lowpass', 300, 1, 0.4, 0.6, 0.4); },
  tick() { if (!this.ctx) return; this.tone('square', 1500, 1200, 0.04, 0.03); },
  ding() { if (!this.ctx) return; this.tone('sine', 880, 870, 0.15, 0.4); this.tone('sine', 1320, 1310, 0.1, 0.5, 0.08); },
  comboChime(chain) {
    if (!this.ctx || chain < 2) return;
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
    const f = scale[Math.min(scale.length - 1, chain - 2)];
    this.tone('triangle', f, f * 1.01, 0.085, 0.16);
  },
  compoundDrop(v) {
    if (!this.ctx) return;
    const k = clamp(v / 14, 0.5, 1);
    this.tone('sine', 88, 32, 0.52 * k, 0.34);
    this.burst('bandpass', 2800, 1.8, 0.45 * k, 0.09);
  },
};

// ================= EFFECTS =================
const FX = { dust: [], rings: [], texts: [], stars: null };
const PUFF = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2, r = i ? 26 : 0, x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, R = i ? 30 : 40;
    const gr = g.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const _ray = new THREE.Raycaster();
{
  for (let i = 0; i < 180; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: PUFF, color: 0xd9cbb4, transparent: true, depthWrite: false, opacity: 0 }));
    s.visible = false; scene.add(s); FX.dust.push({ s, v: V3(), life: 0, max: 1, size: 0.2 });
  }
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.visible = false; scene.add(m); FX.rings.push({ m, life: 0 });
  }
  for (let i = 0; i < 10; i++) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false }));
    s.renderOrder = 20; s.visible = false; overlayScene.add(s); FX.texts.push({ s, c, t, life: 0, v: V3() });
  }
  const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.018 : 0.042, a = i / 10 * Math.PI * 2; i ? st.lineTo(Math.sin(a) * r, Math.cos(a) * r) : st.moveTo(0, r); }
  const sg = new THREE.ExtrudeGeometry(st, { depth: 0.012, bevelEnabled: false }); sg.center();
  FX.stars = new THREE.Group(); FX.stars.visible = false; scene.add(FX.stars);
  // the contact flash: a bright blink at the point of a big break, gone in about two frames
  FX.flash = { s: new THREE.Sprite(new THREE.SpriteMaterial({ map: PUFF, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })), life: 0, size: 0.5 };
  FX.flash.s.material.color.setRGB(3.2, 2.9, 2.4); FX.flash.s.visible = false; FX.flash.s.renderOrder = 3; scene.add(FX.flash.s);
  for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(sg, std(0xffd23f, 0.3, 0.2, { emissive: 0xffb000, emissiveIntensity: 1.6 })); FX.stars.add(m); }
}
function spawnDust(p, n, speed, color = 0xd9cbb4) {
  for (let i = 0; i < n; i++) {
    const d = FX.dust.find(x => x.life <= 0); if (!d) return;
    d.life = d.max = rand(0.6, 1.3); d.size = rand(0.12, 0.3) * (0.7 + speed * 0.06);
    d.s.position.copy(p).add(_v.set(rand(-0.1, 0.1), rand(0, 0.08), rand(-0.1, 0.1)));
    d.v.set(rand(-1, 1), rand(0.2, 1.2), rand(-1, 1)).normalize().multiplyScalar(rand(0.3, 1) * (0.6 + speed * 0.18));
    d.s.material.color.set(color); d.s.material.rotation = rand(0, 6.28); d.rot = rand(-1.2, 1.2); d.s.visible = true;
  }
}
const FLASH_LIFE = 0.07;
function spawnFlash(p, size) {
  const f = FX.flash; f.life = FLASH_LIFE; f.size = size; f.s.position.copy(p); f.s.visible = true;
}
function spawnRing(p, size, color = 0xffffff) {
  const r = FX.rings.find(x => x.life <= 0) || FX.rings[0];
  r.life = 1; r.size = size; r.m.position.copy(p); r.m.material.color.set(color); r.m.visible = true;
}
let lastTextAt = -1;
// follow: a body part key. The word then rides just above that part (an x-ray break's label stays on the bone)
// rather than drifting up from where it was spawned.
function spawnText(p, big, small, color = '#ffd23f', force = false, follow = null) {
  // keep the comic words readable: at most one every 0.3s (real time), stacked above any word still nearby
  const now = performance.now() / 1000;
  if (!force && now - lastTextAt < 0.3) return;
  lastTextAt = now;
  let lift = 0; for (const o of FX.texts) if (o.life > 0.6 && o.s.position.distanceTo(p) < 0.9) lift += 0.42;
  p = p.clone(); p.y += lift;
  const T = FX.texts.find(x => x.life <= 0) || FX.texts[0];
  const g = T.c.getContext('2d'); g.clearRect(0, 0, 512, 256); g.textAlign = 'center'; g.lineJoin = 'round';
  // starburst backing
  g.save(); g.translate(256, 118); g.scale(1.9, 1); g.beginPath();
  for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, r = (i % 2 ? 50 : 82) * rand(0.88, 1.1); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  g.closePath(); g.restore(); g.fillStyle = 'rgba(255,248,225,0.92)'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#1b0b02'; g.stroke();
  let fs = 96; g.font = fs + 'px Bungee, Impact, sans-serif'; const w = g.measureText(big).width; if (w > 440) { fs = Math.floor(fs * 440 / w); g.font = fs + 'px Bungee, Impact, sans-serif'; }
  const gr = g.createLinearGradient(0, 130 - fs * 0.75, 0, 130); gr.addColorStop(0, '#fff6c8'); gr.addColorStop(0.55, color); gr.addColorStop(1, color);
  g.lineWidth = Math.max(10, fs * 0.17); g.strokeStyle = '#1b0b02'; g.strokeText(big, 256, 130 + (96 - fs) * 0.3); g.fillStyle = gr; g.fillText(big, 256, 130 + (96 - fs) * 0.3);
  if (small) { g.font = '800 40px Inter, Arial, sans-serif'; g.lineWidth = 9; g.strokeText(small, 256, 196); g.fillStyle = '#fff'; g.fillText(small, 256, 196); }
  T.t.needsUpdate = true; T.life = 1.4; T.s.position.copy(p); T.follow = RB[follow] ? follow : null; T.lift = lift; T.v.set(rand(-0.3, 0.3), 1.1, rand(-0.3, 0.3)); T.s.visible = true; T.s.material.rotation = rand(-0.15, 0.15);
}
const bruiseMat = (tex, op) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, transparent: true, depthWrite: false, opacity: op, polygonOffset: true, polygonOffsetFactor: -4 });
const SKIN_PARTS = new Set(['head', 'forearmL', 'forearmR']);
const decals = [];
function addDecal(part, worldPoint, dirWorld, size) {
  if (decals.length > 60) return;
  const g = RV[part].g, b = RB[part], P = PARTS[part];
  const r = b.rotation(); _q.set(r.x, r.y, r.z, r.w).invert();
  const t = b.translation();
  const local = _v.set(worldPoint.x - t.x, worldPoint.y - t.y, worldPoint.z - t.z).applyQuaternion(_q);
  let rad = P.col.t === 'ball' ? P.col.r : P.col.t === 'cap' ? P.col.r : Math.min(P.col.h[0], P.col.h[2]) + 0.02;
  const axisPt = P.col.t === 'cap' ? V3(0, clamp(local.y, -P.col.hh, P.col.hh), 0) : V3(0, P.col.t === 'rbox' ? clamp(local.y, -P.col.h[1], P.col.h[1]) : 0, 0);
  const n = local.clone().sub(axisPt); if (n.lengthSq() < 1e-6) n.set(0, 0, 1); n.normalize();
  // find the visible surface radius along n by raycasting the shell meshes
  g.updateMatrixWorld(true);
  const wA = axisPt.clone().applyMatrix4(g.matrixWorld), wN = n.clone().transformDirection(g.matrixWorld);
  _ray.set(wA.clone().addScaledVector(wN, 0.6), wN.clone().negate()); _ray.far = 0.6;
  const hit = _ray.intersectObjects(RV[part].flesh.filter(o => o.userData.shell), false)[0];
  if (hit) rad = Math.max(0.03, 0.6 - hit.distance);
  const R = rad + 0.003, th = Math.min(1.0, size / (2 * R));
  const geo = new THREE.SphereGeometry(R, 14, 6, 0, Math.PI * 2, 0, th);
  { const pa = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < pa.count; i++) uv.setXY(i, pa.getX(i) / size + 0.5, pa.getZ(i) / size + 0.5); }
  const skin = SKIN_PARTS.has(part);
  const m = new THREE.Mesh(geo, bruiseMat(skin ? TX.bruise : TX.scuff, 0));
  m.position.copy(axisPt); m.quaternion.setFromUnitVectors(V3(0, 1, 0), n); m.rotateY(rand(0, 6));
  m.userData.target = skin ? rand(0.75, 1) : rand(0.5, 0.75);
  g.add(m); decals.push(m); RV[part].flesh.push(m); m.userData.mat = m.material;
}

// ================= INJURY MODEL =================
const TIER = [
  null,
  { name: 'Contusion', color: '#c39bd3', pts: 30, bill: 480 },
  { name: 'Sprain', color: '#ffd23f', pts: 140, bill: 1900 },
  { name: 'Hairline fracture', color: '#ff9f43', pts: 480, bill: 4800 },
  { name: 'Displaced fracture', color: '#ff4757', pts: 1100, bill: 12500 },
  { name: 'Compound fracture', color: '#ff1f3d', pts: 2400, bill: 48000 },
];
const PART_BONES = {
  head: [{ k: 'skull', n: 'Skull', w: 3, t: 1.3, m: 1.8 }, { k: 'jaw', n: 'Mandible (jaw)', w: 2, t: 1.0 }, { k: 'nasal', n: 'Nasal bone', w: 2, t: 0.6 }, { k: 'orbital', n: 'Orbital floor', w: 1, t: 0.8 }],
  chest: [{ k: 'ribs', n: 'Rib', w: 5, t: 0.85, side: 1, rib: 1 }, { k: 'clavicle', n: 'Clavicle', w: 3, t: 0.8, side: 1 }, { k: 'sternum', n: 'Sternum', w: 1, t: 1.2 }, { k: 'scapula', n: 'Scapula', w: 1, t: 1.3, side: 1 }, { k: 'spineT', n: 'Thoracic vertebra', w: 1, t: 1.5, m: 2 }],
  pelvis: [{ k: 'pelvis', n: 'Pelvis', w: 3, t: 1.4, m: 1.5 }, { k: 'coccyx', n: 'Coccyx (tailbone)', w: 3, t: 0.7 }, { k: 'spineL', n: 'Lumbar vertebra', w: 1, t: 1.5, m: 2 }, { k: 'sacrum', n: 'Sacrum', w: 1, t: 1.4 }],
  upperArm: [{ k: 'humerus', n: 'Humerus', w: 1, t: 1.1, long: 1 }],
  forearm: [{ k: 'radius', n: 'Radius', w: 3, t: 0.9, long: 1 }, { k: 'ulna', n: 'Ulna', w: 2, t: 0.95, long: 1 }, { k: 'wrist', n: 'Scaphoid (wrist)', w: 2, t: 0.7 }, { k: 'hand', n: 'Metacarpals', w: 2, t: 0.6 }],
  thigh: [{ k: 'femur', n: 'Femur', w: 1, t: 1.6, m: 1.6, long: 1 }],
  shin: [{ k: 'tibia', n: 'Tibia', w: 3, t: 1.15, long: 1 }, { k: 'fibula', n: 'Fibula', w: 2, t: 0.9, long: 1 }],
  foot: [{ k: 'foot', n: 'Calcaneus (heel)', w: 2, t: 1.0 }, { k: 'foot', n: 'Metatarsals', w: 3, t: 0.7 }, { k: 'foot', n: 'Talus', w: 1, t: 1.0 }],
};
const PART_JOINT = {
  head: { k: 'neck', sprain: 'Whiplash', disloc: null },
  upperArm: { k: 'shoulder', sprain: 'Rotator cuff strain', disloc: 'Dislocated shoulder' },
  forearm: { k: 'elbow', sprain: 'Elbow sprain', disloc: 'Dislocated elbow' },
  thigh: { k: 'hip', sprain: 'Hip flexor strain', disloc: 'Dislocated hip' },
  shin: { k: 'knee', sprain: 'MCL sprain', disloc: 'Torn ACL' },
  foot: { k: 'ankle', sprain: 'Rolled ankle', disloc: 'Dislocated ankle' },
};
const PART_LABEL = { head: 'Head', chest: 'Chest', pelvis: 'Hips', upperArm: 'Upper arm', forearm: 'Forearm', thigh: 'Thigh', shin: 'Shin', foot: 'Foot' };
const COMPOUND_NAME = { skull: 'Depressed skull fracture', spineT: 'Burst fracture', spineL: 'Burst fracture', pelvis: 'Open-book pelvic fracture', ribs: 'Comminuted rib fracture' };
const SIDE = { L: 'Left ', R: 'Right ', '': '' };

let RUN = null;
function newRun() {
  RUN = {
    score: 0, chain: 0, comboT: 0, injuries: [], bones: {}, parts: {}, ribs: { L: new Set(), R: new Set() },
    concussion: 0, headHits: 0, surfaces: new Set(), hits: {}, alarms: new Set(), glass: new Set(), tricks: [], partAwards: {}, firstHit: null, lastHit: {}, fractures: 0, bill: 0,
    maxAir: 0, hype: 0, airSteerSeconds: 0, airFlailSeconds: 0, lastContact: 0, name: pick(['Chad', 'Brock', 'Dale', 'Gus', 'Rusty', 'Lenny', 'Biff', 'Todd', 'Kyle', 'Moe']) + ' ' + pick(['McFall', 'Tumbleton', 'Crumple', "O'Shatter", 'Wobbleby', 'Thudd', 'Brakowski', 'Splatz']),
    admitted: new Date(),
  };
}
function weighted(list) { let s = 0; for (const b of list) s += b.w; let r = runRandom() * s; for (const b of list) { if ((r -= b.w) <= 0) return b; } return list[0]; }
const SCORE_TUNE = { comboCap: 8, fatigueStep: 0.15, fatigueFloor: 0.5 };   // fatigue: CV 0.74 → 0.33 on plaza, median unchanged
const comboMult = () => Math.min(SCORE_TUNE.comboCap, 1 + RUN.chain * 0.25);
// Crowd Hype (Arcade): a full crowd pays 40% more on everything scored from then on
const hypeMult = () => isSafety() || !RUN ? 1 : 1 + 0.4 * RUN.hype;

// Each new diagnosis on a body part that's already been hurt this run pays a little less, so one
// unlucky limb pinballing around can't swing a run as far as a crash that spreads the damage.
const partFatigue = n => Math.max(SCORE_TUNE.fatigueFloor, 1 - SCORE_TUNE.fatigueStep * (n - 1));
function award(part, key, label, detail, tier, base, extraBill = 0) {
  const n = RUN.partAwards[part] = (RUN.partAwards[part] || 0) + 1;
  const claim = RUN.odKit?.claims ? DriveKit.claim(RUN.odKit,n) : 1;
  const pts = Math.round(base * comboMult() * partFatigue(n) * hypeMult() * CalledShot.mult() * claim);
  if(claim!==1)detail+=claim?' · '+claim+'× cover':' · Repeat denied';
  CalledShot.credit(pts);
  RUN.score += pts; RUN.bill += (TIER[tier]?.bill || 0) + extraBill;
  RUN.injuries.push({ part, key, label, detail, tier, pts });
  RUN.parts[part] = Math.max(RUN.parts[part] || 0, tier);
  RUN.chain += tier >= 4 ? 2 : 1; RUN.comboT = 1.8;
  HUD.card(label, detail, TIER[tier]?.color || '#c39bd3', pts, comboMult());
  HUD.bodymap();
  return pts;
}

function injure(part, v, contactSide) {
  const type = partType(part), side = partSide(part);
  const bone = weighted(PART_BONES[type]);
  const eff = v / bone.t;
  let tier = eff < 3.2 ? 0 : eff < 5.4 ? 1 : eff < 7.4 ? 2 : eff < 9.6 ? 3 : eff < 13 ? 4 : 5;
  if (!tier) return 0;
  const J = PART_JOINT[type];
  const bSide = bone.side ? contactSide : side;
  const label = SIDE[bSide] + (bone.rib ? 'Rib' : bone.n);
  if (tier === 1) {
    const key = 'contusion-' + part;
    if (RUN.bones[key]) { if(!RUN.odKit?.claims)RUN.score += Math.round(10 * comboMult()); return 1; }
    RUN.bones[key] = 1;
    award(part, key, SIDE[side] + PART_LABEL[type], 'Contusion', 1, 30); return 1;
  }
  if (tier === 2 && J && runRandom() < 0.6) {
    const key = J.k + '-' + side; if ((RUN.bones[key] || 0) >= 2) { if(!RUN.odKit?.claims)RUN.score += 20; return 2; }
    RUN.bones[key] = 2; award(part, key, SIDE[side] + J.sprain, 'Soft tissue', 2, 140); return 2;
  }
  if (tier === 3 && J && J.disloc && runRandom() < 0.35) {
    const key = J.k + '-' + side; if ((RUN.bones[key] || 0) >= 3) { if(!RUN.odKit?.claims)RUN.score += 40; return 3; }
    RUN.bones[key] = 3; award(part, key, SIDE[side] + J.disloc, 'Dislocation', 3, 450);
    loosenJoint(part, type === 'upperArm' ? 1.2 : 0.8); return 3;
  }
  if (tier === 2) tier = 2; // bone bruise
  // bone injury
  let key = bone.k + (bSide && bone.k !== 'spineT' && bone.k !== 'spineL' && bone.k !== 'sternum' ? '-' + bSide : '');
  let name = label, detail = tier === 2 ? 'Bone bruise' : tier === 5 ? (COMPOUND_NAME[bone.k] || TIER[5].name) : TIER[tier].name;
  let base = (tier === 2 ? 90 : TIER[tier].pts) * (bone.m || 1);
  if (bone.rib && tier >= 3) {
    const set = RUN.ribs[bSide]; const free = [3, 4, 5, 6, 7, 8, 9, 10].filter(n => !set.has(n));
    if (free.length) { const n = free[Math.floor(runRandom() * free.length)]; set.add(n); name = `${SIDE[bSide]}Rib #${n}`; markRib(bSide, n, tier); }
    else { base *= 0.2; detail = 'Re-fractured'; }
  } else if ((RUN.bones[key] || 0) >= tier) { // already broken this badly: quiet points, no new card or fanfare
    if(!RUN.odKit?.claims)RUN.score += Math.round(base * 0.2 * comboMult()); return Math.min(tier, 2);
  }
  RUN.bones[key] = Math.max(RUN.bones[key] || 0, tier);
  if (tier >= 3) { RUN.fractures++; markBone(key, tier); }
  const insured = tier >= 3 && Circuit.has('fraud');
  const boss = tier >= 3 ? RUN.bossFx?.mod.frac ?? 1 : 1;
  const factor=boss*(insured ? 2 : 1)*(tier>=3 && RUN.fractures===1 && RUN.odKit ? DriveKit.rebate(RUN.odKit,1) : 1);
  award(part, key, name, factor>1 ? detail + ' · '+factor+'×' : detail, tier, base*factor);
  if (tier >= 3) RUN.injuries.at(-1).fracture = true;
  // physical consequences
  if (tier >= 4 && bone.long) {
    kinkLimb(part, tier === 5 ? 0.5 : 0.3);
    const below = { upperArm: 'forearm', forearm: null, thigh: 'shin', shin: 'foot' }[type];
    loosenJoint(part, 0.4);
    if (type === 'forearm' || type === 'shin') loosenJoint(part, 0.5);
    if (below) loosenJoint(below + side, 0.3);
  }
  if (tier >= 4 && (bone.k === 'spineT' || bone.k === 'spineL')) loosenJoint('chest', 0.6);
  return tier;
}
function concuss(v) {
  RUN.headHits++;
  let g = v < 7 ? 1 : v < 10 ? 2 : 3;
  g = Math.max(g, Math.min(3, RUN.concussion + (RUN.headHits >= 3 ? 1 : 0)));
  if (g <= RUN.concussion) return;
  const pts = [0, 300, 750, 1600][g] - [0, 300, 750, 1600][RUN.concussion];
  RUN.concussion = g;
  award('head', 'concussion', 'Concussion', 'Grade ' + g, g + 2, pts, 2100 * g);
  if (g >= 2) { setFace('ko'); SFX.knockout(); Crowd.hype(0.1); }
}

// bone highlight + bent limbs
// tier 4 and 5 glow pure red: the x-ray grade keys on that exact hue to keep them red (see 10-core.js)
const BROKEN_COLORS = { 3: new THREE.Color(0xff9f43), 4: new THREE.Color(0xff0000), 5: new THREE.Color(0xff0000) };
function markBone(key, tier) {
  const mat = boneMats[key]; if (!mat) return;
  mat.userData.broken = tier; mat.color.set(tier >= 4 ? 0xff0000 : 0xffc58a); mat.emissive.copy(BROKEN_COLORS[Math.min(5, tier)]);
  for (const m of boneMeshes[key] || []) if (m.userData.breakMark) m.userData.showMark = true;
}
function markRib(side, n, tier) {
  for (const m of boneMeshes['ribs-' + side] || []) if (m.userData.rib === n) {
    if (!m.userData.ownMat) { m.material = m.material.clone(); m.userData.ownMat = true; }
    m.material.color.set(0xff0000); m.material.emissive.copy(BROKEN_COLORS[Math.min(5, tier)]); m.material.userData.broken = tier;
  }
}
function kinkLimb(part, angle) {
  const limb = RV[part].limb;
  if (!limb) return;
  if (!limb.kinked) {
    const a = rand(0, Math.PI * 2);
    limb.kinked = true;
    limb.axis = V3(Math.cos(a), 0, Math.sin(a));
    limb.cur = 0;
  }
  limb.target = Math.max(limb.target || 0, angle);
}
