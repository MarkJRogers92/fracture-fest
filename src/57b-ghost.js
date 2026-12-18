// ================= BEST-RUN GHOST =================
// Saves the best run per course and mode to localStorage and plays it back as a translucent rider,
// with the chest's route drawn as a line and the hardest hit marked. Time is simulation seconds since
// launch, so slow motion and hit-stop in either run don't knock the two out of step.
const Ghost = (() => {
  const STORE_KEY = 'ff-ghost-v1';
  const FORMAT = 1, FORMAT_V2 = 2;             // v1: raw Int16 @ 20 Hz; v2: delta-zigzag varint @ 12 Hz
  const RATE = 20, RATE_V2 = 12, MAX_TIME = 22; // samples per sim second, longest recording kept
  const BODIES = ORDER.length + 1;       // cart + 13 ragdoll parts
  const STRIDE = BODIES * 7;             // position xyz + quaternion xyzw per body
  const POS_SCALE = 100;                 // centimetre precision, ±327 m range in an Int16

  // Frame payloads are ASCII. Bound the complete serialized value, including
  // metadata, so recordings leave space for progress on smaller devices.
  const BUDGET = 1536 * 1024;
  let store = {}, notice = '';
  try {
    const records = JSON.parse(localStorage.getItem(STORE_KEY));
    if (records && typeof records === 'object' && !Array.isArray(records)) store = records;
  } catch {}
  function compact(records, limit = BUDGET, keep = null) {
    const entries = Object.entries(records);
    const recent = ([key, item]) => key === keep ? Infinity : Number(item?.savedAt) || 0;
    entries.sort((a,b)=>recent(b)-recent(a));
    let used = 2;
    const kept = Object.create(null);
    for (const [key, entry] of entries) {
      const size = JSON.stringify(key).length + JSON.stringify(entry).length + (used === 2 ? 1 : 2);
      if (used + size > limit) break;
      kept[key] = entry;
      used += size;
    }
    return kept;
  }
  function persist(k, entry) {
    let candidate = { ...store, [k]:entry };
    for (const cap of [BUDGET, BUDGET/2, BUDGET/4]) {
      let raw = JSON.stringify(candidate);
      if (raw.length > cap) {
        candidate = compact(candidate, cap, k);
        if (!Object.hasOwn(candidate,k)) break;
        raw = JSON.stringify(candidate);
      }
      try {
        localStorage.setItem(STORE_KEY,raw);
        store = candidate;
        return true;
      } catch (e) {
        if (e.name !== 'QuotaExceededError') break;
      }
    }
    notice = 'Ghost not saved · Check browser storage';
    return false;
  }

  // ---------- encoding ----------
  const toB64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
  const fromB64 = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
  function encode(frames) {
    const out = new Int16Array(frames.length * STRIDE);
    frames.forEach((f, i) => {
      for (let j = 0; j < STRIDE; j++) {
        const v = j % 7 < 3 ? f[j] * POS_SCALE : f[j] * 32767;
        out[i * STRIDE + j] = clamp(Math.round(v), -32767, 32767);
      }
    });
    return toB64(new Uint8Array(out.buffer));
  }
  function encodeV2(frames) {
    const ints = new Int16Array(frames.length * STRIDE);
    frames.forEach((f, i) => {
      for (let j = 0; j < STRIDE; j++) {
        const v = j % 7 < 3 ? f[j] * POS_SCALE : f[j] * 32767;
        ints[i * STRIDE + j] = clamp(Math.round(v), -32767, 32767);
      }
    });
    const out = [];
    for (let i = 0; i < ints.length; i++) {
      const prev = i >= STRIDE ? ints[i - STRIDE] : 0;
      const d = ints[i] - prev;
      let zz = (d << 1) ^ (d >> 31);
      while (zz >= 0x80) { out.push((zz & 0x7f) | 0x80); zz >>>= 7; }
      out.push(zz);
    }
    return toB64(new Uint8Array(out));
  }
  function decodeV2(bytes, n) {
    const total = n * STRIDE;
    if (bytes.length < total || bytes.length > total * 3) return null;
    const ints = new Int16Array(total);
    let idx = 0, p = 0;
    while (idx < total && p < bytes.length) {
      let zz = 0, shift = 0, b = 0;
      do {
        if (p >= bytes.length || shift >= 21) return null;
        b = bytes[p++]; zz |= (b & 0x7f) << shift; shift += 7;
      } while (b & 0x80);
      if (shift > 7 && b === 0) return null;
      const d = (zz >>> 1) ^ -(zz & 1);
      const prev = idx >= STRIDE ? ints[idx - STRIDE] : 0;
      if (Math.abs(prev + d) > 32767) return null;
      ints[idx++] = prev + d;
    }
    if (idx !== total || p !== bytes.length) return null;
    const data = new Float32Array(total);
    for (let i = 0; i < total; i++) data[i] = (i % STRIDE) % 7 < 3 ? ints[i] / POS_SCALE : ints[i] / 32767;
    return data;
  }
  function decode(entry) {
    if (!entry || (entry.v !== FORMAT && entry.v !== FORMAT_V2) || entry.bodies !== BODIES) return null;
    const rate = entry.v === FORMAT_V2 ? RATE_V2 : RATE;
    if (entry.rate !== rate || !Number.isInteger(entry.n) || entry.n < 2 || entry.n > rate * MAX_TIME + 1) return null;
    if (typeof entry.frames !== 'string' || entry.frames.length > entry.n * STRIDE * 4) return null;
    if (entry.peak != null && (!Array.isArray(entry.peak) || entry.peak.length !== 3 || !entry.peak.every(Number.isFinite))) return null;
    try {
      const bytes = fromB64(entry.frames);
      if (entry.v === FORMAT_V2) {
        const data = decodeV2(bytes, entry.n);
        return data ? { ...entry, rate, data } : null;
      }
      if (bytes.byteLength !== entry.n * STRIDE * 2) return null;
      const raw = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2);
      const data = new Float32Array(raw.length);
      for (let i = 0; i < raw.length; i++) data[i] = (i % STRIDE) % 7 < 3 ? raw[i] / POS_SCALE : raw[i] / 32767;
      return { ...entry, rate, data };
    } catch { return null; }
  }

  // ---------- visuals ----------
  const ghostMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0x8fe9ff) }, uAlpha: { value: 0.75 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 uColor; uniform float uAlpha; varying vec3 vN; varying vec3 vV; void main(){ float f = 1. - abs(dot(normalize(vN), normalize(vV))); f = 0.18 + 0.82*pow(f, 2.2); gl_FragColor = vec4(uColor*(0.7+f*0.8), f*uAlpha); }',
    transparent: true, depthWrite: false, toneMapped: false,
  });
  const root = new THREE.Group(); root.visible = false; root.renderOrder = 5; scene.add(root);
  const partMeshes = ORDER.map(key => {
    const c = PARTS[key].col;
    const geo = c.t === 'ball' ? new THREE.SphereGeometry(c.r, 16, 12)
      : c.t === 'cap' ? new THREE.CapsuleGeometry(c.r, c.hh * 2, 4, 12)
      : new THREE.BoxGeometry((c.h[0] + c.r) * 2, (c.h[1] + c.r) * 2, (c.h[2] + c.r) * 2);
    const m = new THREE.Mesh(geo, ghostMat); m.renderOrder = 5; m.frustumCulled = false; root.add(m); return m;
  });
  const cartGhost = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.6, 0.55, 0.92).translate(0, 0.62, 0)),
    new THREE.LineBasicMaterial({ color: 0x8fe9ff, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }));
  cartGhost.frustumCulled = false; root.add(cartGhost);

  // WebGL lines are always 1px wide, so the route is a thin tube instead.
  const trailMat = new THREE.MeshBasicMaterial({ color: 0x8fe9ff, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false });
  let trail = null;
  const marker = new THREE.Group(); marker.visible = false; scene.add(marker);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 40).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x8fe9ff, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  const cross = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.14, 20).rotateX(-Math.PI / 2), ring.material);
  marker.add(ring, cross);

  // ---------- state ----------
  let active = null;        // decoded best run for the current course + mode
  let rec = null;           // current recording
  let launchT = 0, savedThisRun = false;
  // Shopping cart keeps the original key; other rides get their own ghost per course and mode.
  const key = () => `${activeCourse.id}:${isSafety() ? 'safety' : 'arcade'}${Vehicles.current.id === 'cart' ? '' : ':' + Vehicles.current.id}${Mutators.suffix()}${Dressing.suffix()}`;
  const enabled = () => typeof settings === 'undefined' || settings.ghost !== false;

  function buildTrail() {
    if (trail) { scene.remove(trail); trail.geometry.dispose(); trail = null; }
    marker.visible = false;
    if (!active) return;
    const chest = 1 + ORDER.indexOf('chest');
    const pts = [];
    for (let i = 0; i < active.n; i++) {
      const o = i * STRIDE + chest * 7, d = active.data;
      const p = V3(d[o], d[o + 1], d[o + 2]);
      if (!pts.length || pts.at(-1).distanceToSquared(p) > 0.04) pts.push(p);
    }
    if (pts.length < 2) return;
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    trail = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.min(400, pts.length * 4), 0.035, 6, false), trailMat);
    trail.frustumCulled = false; trail.renderOrder = 4; scene.add(trail);
    if (active.peak) {
      const [x, y, z] = active.peak, floor = groundAt(x, z);
      marker.position.set(x, Number.isFinite(floor) ? floor + 0.03 : y - 0.2, z);
      marker.visible = true;
    }
  }

  function setVisible(on) {
    const show = on && enabled() && Boolean(active);
    if (trail) trail.visible = show;
    marker.visible = show && Boolean(active?.peak);
    if (!show) root.visible = false;
  }

  function reset() {
    rec = null; savedThisRun = false;
    active = Circuit.terminal || Wreck.active || LaneParty.active ? null : decode(store[key()]);
    buildTrail();
    setVisible(true);
  }

  function sample() {
    const f = new Float32Array(STRIDE);
    const put = (i, t, r) => { f.set([t.x, t.y, t.z, r.x, r.y, r.z, r.w], i * 7); };
    put(0, cartBody.translation(), cartBody.rotation());
    ORDER.forEach((k, i) => put(i + 1, RB[k].translation(), RB[k].rotation()));
    return f;
  }

  function startRecording() { launchT = G.simT; rec = { frames: [sample()], scores: [RUN?.score ?? 0], peak: null, peakSpeed: 0 }; }

  function impact(speed) {
    if (!rec || speed <= rec.peakSpeed) return;
    const c = RB.chest.translation();
    rec.peakSpeed = speed; rec.peak = [+c.x.toFixed(2), +c.y.toFixed(2), +c.z.toFixed(2)];
  }

  const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
  function pose(time) {
    const d = active.data, last = active.n - 1, rate = active.rate || RATE;
    const fi = clamp(time * rate, 0, last), i = Math.floor(fi), j = Math.min(i + 1, last), b = fi - i;
    const apply = (obj, body) => {
      const a = i * STRIDE + body * 7, c = j * STRIDE + body * 7;
      obj.position.set(lerp(d[a], d[c], b), lerp(d[a + 1], d[c + 1], b), lerp(d[a + 2], d[c + 2], b));
      obj.quaternion.copy(_q.set(d[a + 3], d[a + 4], d[a + 5], d[a + 6]).normalize()).slerp(_q2.set(d[c + 3], d[c + 4], d[c + 5], d[c + 6]).normalize(), b);
    };
    apply(cartGhost, 0);
    partMeshes.forEach((m, k) => apply(m, k + 1));
    // fade out over the last second of the recording so it doesn't freeze in place forever
    const remaining = last / rate - time;
    ghostMat.uniforms.uAlpha.value = 0.75 * clamp(remaining + 1, 0, 1);
    cartGhost.material.opacity = 0.55 * clamp(remaining + 1, 0, 1);
  }

  function update() {
    const running = ['rolling', 'ragdoll', 'settle'].includes(G.state);
    if (running && !Circuit.terminal && !Wreck.active && !LaneParty.active) {
      if (!rec) startRecording();
      const t = G.simT - launchT;
      if (t <= MAX_TIME && t >= rec.frames.length / RATE_V2) { rec.frames.push(sample()); rec.scores.push(RUN?.score ?? 0); }
    }
    setVisible(G.state === 'aim' || running);
    root.visible = running && enabled() && Boolean(active);
    if (root.visible) pose(G.simT - launchT);
    if (marker.visible && !settings.motion) ring.material.opacity = 0.55 + 0.2 * Math.sin(G.simT * 4);
  }

  // Called from both report paths with a score where higher is better. Returns true when this run became the new ghost.
  function finish(score) {
    notice = '';
    setVisible(false);
    const run = rec; rec = null;
    if (!run || run.frames.length < 2 || !(score > 0) || savedThisRun) return false;
    const k = key(), old = store[k];
    if (old && old.score >= score && active) return false;
    const entry = { v: FORMAT_V2, build: '2.6', course: activeCourse.id, mode: isSafety() ? 'safety' : 'arcade', rate: RATE_V2, bodies: BODIES,
      n: run.frames.length, score, peak: run.peak, scores: isSafety() ? undefined : run.scores, savedAt: Date.now(), frames: encodeV2(run.frames) };
    if (!persist(k,entry)) return false;
    savedThisRun = true; active = decode(entry); buildTrail(); setVisible(false);
    return true;
  }

  // Racing readout: the ghost's running score at the current moment of this run, and its final total.
  function pace() {
    if (!active || !enabled() || !rec) return null;
    const t = G.simT - launchT, s = active.scores, rate = active.rate || RATE;
    const now = Array.isArray(s) && s.length ? s[clamp(Math.floor(t * rate), 0, s.length - 1)] : null;
    return { now, final: active.score, t };
  }

  function clear() { store = {}; try { localStorage.removeItem(STORE_KEY); } catch {} active = null; buildTrail(); setVisible(false); }

  return { reset, update, impact, finish, clear, pace, compact, BUDGET, get notice(){return notice;}, encode, encodeV2, decode, hide: () => setVisible(false),
    get best() { return active ? { score: active.score, frames: active.n, seconds: (active.n - 1) / (active.rate || RATE), peak: active.peak } : null; } };
})();
