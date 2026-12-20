// ================= IMPACT AND PROXIMITY SOUND LAYER =================
// Small synthesized details augment the existing one-shot impact mix. No
// random values are consumed, so sound never changes the physics/replay seed.
const ImpactSound = (() => {
  const KIND = {
    metal: { freq: 410, noise: 0.23, color: 'bandpass', filter: 1700 },
    masonry: { freq: 92, noise: 0.21, color: 'lowpass', filter: 650 },
    grass: { freq: 118, noise: 0.10, color: 'lowpass', filter: 480 },
    pad: { freq: 86, noise: 0.10, color: 'lowpass', filter: 420 },
    wood: { freq: 248, noise: .14, color: 'bandpass', filter: 1320 },
    tile: { freq: 760, noise: .13, color: 'highpass', filter: 2480 },
    glass: { freq: 1600, noise: .15, color: 'highpass', filter: 4250 },
    water: { freq: 126, noise: .21, color: 'bandpass', filter: 970 },
    paper: { freq: 112, noise: .21, color: 'bandpass', filter: 2150 },
    cloth: { freq: 74, noise: .14, color: 'lowpass', filter: 320 },
    prop: { freq: 176, noise: 0.18, color: 'bandpass', filter: 980 },
  };
  const WRECK = {
    screen: [1560, 4820, .15, 'glass'],
    files: [158, 2380, .13, 'paper'],
    books: [142, 1340, .14, 'paper'],
    bands: [260, 860, .13, 'cloth'],
    hubcap: [820, 2900, .14, 'metal'],
    snow: [108, 940, .12, 'cloth'],
    atoms: [1870, 3870, .12, 'glass'],
    hardware: [580, 2350, .16, 'metal'],
    bench: [155, 780, .22, 'wood'],
    display: [670, 1960, .16, 'shelf'],
    gate: [460, 1250, .19, 'metal'],
    bin: [218, 1070, .15, 'metal'],
    buffet: [870, 2240, .15, 'metal'],
    luggage: [210, 620, .20, 'cloth'],
    carton: [320, 980, .11, 'paper'],
    glass: [1800, 4200, .15, 'glass'],
    sign: [490, 1680, .17, 'metal'],
    table: [220, 860, .18, 'wood'],
    chair: [390, 1300, .13, 'wood'],
  };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  let bed = null, noiseGain = null, wheelGain = null, low = null;
  let active = false, breathAt = 0;
  let hitAt = -Infinity, hitWeight = 0, hitTier = 0;
  let severeAt = -Infinity, duckUntil = 0;

  function context() { return AU?.ctx || null; }
  function bus() { return AU?.out || null; }
  function panAt(position) {
    if (!position || !G?.cam || !camera) return 0;
    const dx = position.x - camera.position.x, dz = position.z - camera.position.z;
    if (camera.matrixWorld?.elements) {
      const e = camera.matrixWorld.elements;
      const right = dx * e[0] + (position.y - camera.position.y) * e[1] + dz * e[2];
      return clamp(right / 10, -0.85, 0.85);
    }
    const yaw = G.cam.yaw ?? 0;
    return clamp((dx * Math.cos(yaw) - dz * Math.sin(yaw)) / 12, -0.8, 0.8);
  }
  function spatial(position) {
    const C = context(), out = bus(); if (!C || !out) return null;
    const gain = C.createGain();
    const p = camera.position;
    gain.gain.value = position ? 1 / (1 + .085 * Math.max(0, Math.hypot(position.x - p.x, position.y - (p.y || 0), position.z - p.z) - 4)) : 1;
    let tail = gain;
    if (C.createStereoPanner) { const p = C.createStereoPanner(); p.pan.value = panAt(position); gain.connect(p); tail = p; }
    tail.connect(out);
    return { gain, tail };
  }
  function envelope(node, peak, now, attack, decay) {
    node.gain.cancelScheduledValues(now);
    node.gain.setValueAtTime(0.0001, now);
    node.gain.linearRampToValueAtTime(Math.max(0.0001, peak), now + attack);
    node.gain.exponentialRampToValueAtTime(0.0001, now + attack + decay);
  }
  function tone(freq, peak, duration, position, type = 'sine', bend = 0) {
    const C = context(); if (!C || !bus()) return;
    const s = spatial(position); if (!s) return;
    const o = C.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, C.currentTime);
    if (bend) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * bend), C.currentTime + duration * .65);
    const g = C.createGain(); envelope(g, peak, C.currentTime, .004, duration);
    o.connect(g); g.connect(s.gain);
    const end = C.currentTime + duration + .035;
    o.start(); o.stop(end);
    o.onended = () => { try { o.disconnect(); g.disconnect(); s.gain.disconnect(); s.tail.disconnect(); } catch {} };
  }
  function noise(freq, peak, duration, position, mode = 'bandpass') {
    const C = context(); if (!C || !bus() || !AU.noise) return;
    const s = spatial(position); if (!s) return;
    const source = C.createBufferSource(); source.buffer = AU.noise;
    const filter = C.createBiquadFilter(); filter.type = mode; filter.frequency.value = freq; filter.Q.value = mode === 'bandpass' ? 1.1 : .7;
    const g = C.createGain(); envelope(g, peak, C.currentTime, .003, duration);
    source.connect(filter); filter.connect(g); g.connect(s.gain);
    source.start(); source.stop(C.currentTime + duration + .03);
    source.onended = () => { try { source.disconnect(); filter.disconnect(); g.disconnect(); s.gain.disconnect(); s.tail.disconnect(); } catch {} };
  }
  function breath() {
    const C = context(); if (!C || !AU.noise) return;
    const s = spatial(null); if (!s) return;
    const src = C.createBufferSource(), filter = C.createBiquadFilter(), g = C.createGain();
    src.buffer = AU.noise; filter.type = 'bandpass'; filter.frequency.value = 920; filter.Q.value = .6;
    envelope(g,.019,C.currentTime,.045,.21); src.connect(filter); filter.connect(g); g.connect(s.gain);
    src.start(); src.stop(C.currentTime + .28);
    src.onended = () => { try { src.disconnect(); filter.disconnect(); g.disconnect(); s.gain.disconnect(); s.tail.disconnect(); } catch {} };
  }
  function startBed() {
    const C = context(); if (!C || !bus() || active) return;
    low = C.createOscillator(); low.type = 'sawtooth'; low.frequency.value = 46;
    const filter = C.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 120;
    bed = C.createGain(); bed.gain.value = 0; wheelGain = bed; noiseGain = filter;
    low.connect(filter); filter.connect(bed); bed.connect(bus());
    const source = low, output = bed;
    source.onended = () => { try { source.disconnect(); filter.disconnect(); output.disconnect(); } catch {} };
    low.start(); active = true;
  }
  function update(dt, state, speed = 0, rideId = 'cart', load = 0, charge = 0) {
    const C = context();
    if (!C || !bus() || !settings?.volume || document.hidden || !['aim', 'rolling', 'ragdoll'].includes(state)) { if (active || bed) stop(); return; }
    startBed();
    const t = C.currentTime, v = clamp(Math.abs(speed) / 14, 0, 1);
    const effort = clamp(load, 0, 1), wind = state === 'rolling' ? v : state === 'ragdoll' ? v * .75 : clamp(charge, 0, 1) * .24;
    const seat = rideId === 'wheelchair' ? 1.2 : rideId === 'wagon' ? .85 : rideId === 'chair' ? 1.4 : rideId === 'gurney' ? .65 : 1;
    // A severe hit briefly makes room; the next frames ease the bed back.
    const room = t < duckUntil ? .4 : 1;
    wheelGain.gain.setTargetAtTime((wind * .025 + effort * .008) * seat * room, t, room < 1 ? .03 : .11);
    noiseGain.frequency.setTargetAtTime(90 + wind * 490 + effort * 240, t, .12);
    const motor=rideId==='scooter' && state==='rolling';
    low.frequency.setTargetAtTime(motor ? 72+wind*138+effort*64 : 36+wind*22+(rideId==='chair'?7:0),t,motor?.065:.16);
    if (state === 'aim' && settings.reactions === 'full' && charge > .55 && t >= breathAt) {
      breathAt = t + 1.35;
      breath();
    }
  }
  // A severe hit gets a felt body thump and a short, soft ring, and clears
  // room for the fracture samples and crowd: Music and the wheel bed dip for
  // a moment, then recover. Replay has already merged its own contacts.
  function severe(kind, velocity, position, time) {
    if (time != null) {
      if (time >= severeAt && time - severeAt < .25) return;
      severeAt = time;
    }
    duckUntil = context().currentTime + .32;
    Music.duck(.54, .34);
    tone(58, .05 * velocity, .24, position, 'sine', .7);
    tone(clamp(kind.freq * .75, 280, 660), .009 * velocity, .5, position, 'sine', .985);
  }
  function hit(effect, time = context()?.currentTime) {
    const C = context(); if (!C || !bus() || !settings?.volume || !effect) return false;
    if (document.hidden) return false;
    // One gate for both layers of a live hit. A severe fracture must
    // always cut through a lighter scrape. Replay has already merged its
    // impacts, so it passes null and never consults the live clock.
    const tier = effect.tier || 0;
    if (time != null) {
      const weight = effect.speed + tier * .6;
      if (time >= hitAt && time - hitAt <= .085 && weight <= hitWeight * 1.7 &&
          !(tier >= 4 && tier > hitTier)) return false;
      hitAt = time; hitWeight = weight; hitTier = tier;
    }
    const kind = KIND[effect.material] || KIND[effect.kind] || KIND.prop, velocity = clamp((effect.speed || 0) / 17, .15, 1);
    if (tier >= 4) severe(kind, velocity, effect.position, time);
    // Change the envelope of the existing voices. A soft landing dies
    // away quickly. A ringing metal hit holds its pitch longer.
    const metal=effect.kind==='metal', soft=effect.kind==='pad'||effect.kind==='grass';
    tone(kind.freq, .045 * velocity, metal ? .18+.11*velocity : soft ? .13 : .18,
      effect.position, metal ? 'triangle' : 'sine', metal ? .76 : .58);
    noise(kind.filter, kind.noise * velocity, soft ? .08+velocity*.05 : .10+velocity*.09, effect.position, kind.color);
    if (effect.material==='glass'||effect.material==='tile')
      tone(kind.freq*1.52,.022*velocity,.31,effect.position,'sine',.99);
    if (effect.material==='water') tone(165,.033*velocity,.16,effect.position,'sine',2.5);
    if (effect.material==='wood') tone(126,.038*velocity,.13,effect.position,'triangle',.9);
    const d = effect.direction;
    if (d && Math.abs(d.x) > .58) tone(235, .016 * velocity, .09, effect.position, 'triangle', .76);
    return true;
  }
  // Queue the last falling piece on simulation time. Pause, slow motion,
  // clip rendering and backward seeks must never leave a real-time timer.
  function wreck(event, tail = false) {
    const C = context();
    if (!C || !bus() || !settings.volume || document.hidden || !event || event.partial ||
        !(event.pieces?.length || event.spray?.length) || !WRECK[event.kind]) return false;
    const [freq, band, peak, material] = WRECK[event.kind];
    const level = clamp((event.impulse || 30) / 90, .25, 1) * peak;
    const position = event.position;
    if (tail) {
      tone(freq * .69, level * .52, .13, position, 'triangle', .5);
      noise(band * .61, level * .42, .13, position, 'lowpass');
    } else {
      const ring = material === 'metal' || material === 'glass';
      tone(freq, level, ring ? .29 : .19, position, ring ? 'triangle' : 'sine', ring ? .91 : .7);
      noise(band, level * .62, material === 'cloth' ? .24 : .15, position, material === 'glass' ? 'highpass' : 'bandpass');
    }
    return true;
  }
  function record(run, time, events, glass) {
    const cues = run.foley ??= [];
    const tails = run.tails ??= [];
    function cue(event, tail = false) {
      // Limit a chain to three distinct material sounds in 85 ms.
      // Choose them once on the recording clock, even when sound is off.
      let count = 0;
      for (let i=cues.length-1; i>=0 && run.time-cues[i].time < .085; i--) {
        const prev = cues[i];
        if (++count >= 3 || (prev.event.kind === event.kind && prev.tail === tail)) return;
      }
      cues.push({ event, time: run.time, tail });
      wreck(event, tail);
    }
    function collect(log, key) {
      if (!log) return;
      for (let i = run[key] || 0; i < log.length; i++) {
        const event = log[i];
        if (event.partial || !WRECK[event.kind] || !(event.pieces?.length || event.spray?.length)) continue;
        cue(event);
        if (event.lastDelay > 0) tails.push(event);
      }
      run[key] = log.length;
    }
    collect(events, 'wreckCount');
    collect(glass, 'glassCount');
    for (let i = tails.length - 1; i >= 0; i--) {
      const event = tails[i];
      if (time < event.t + event.lastDelay) continue;
      tails.splice(i, 1);
      cue(event, true);
    }
  }
  function resetHits() { hitAt = severeAt = -Infinity; hitWeight = hitTier = duckUntil = 0; }
  function stop() {
    active = false; breathAt = 0;
    resetHits();
    if (bed) {
      const end = bed.context?.currentTime ?? context()?.currentTime ?? 0;
      bed.gain.setTargetAtTime(0, end, .025);
      low.stop(end + .1);
    }
    bed = noiseGain = wheelGain = low = null;
  }
  return { update, hit, wreck, record, stop, resetHits };
})();
