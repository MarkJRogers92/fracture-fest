// ================= ADAPTIVE PROCEDURAL SOUNDTRACK =================
// Zero-asset WebAudio funk/punk groove engine routed into AU.out (so AU.lp
// sweeps it underwater during slow-mo and slams back open on impact).
const Music = (() => {
  const BPM = 128;
  const STEP_S = 60 / BPM / 4; // 16th note
  const BASS = [55, 0, 55, 0, 65.41, 0, 73.42, 0, 55, 0, 82.41, 0, 73.42, 65.41, 61.74, 0];
  const STAB = [220, 0, 0, 261.63, 0, 0, 293.66, 0, 220, 0, 0, 329.63, 0, 293.66, 0, 0];
  let bus = null, timer = 0, nextNote = 0, step = 0, active = false, level = 0;
  let duckUntil = 0, duckGain = 1;
  let curCharge = 0, curHype = 0, volume = 0;

  function ensureBus() {
    if (!AU.ctx || !AU.out) return null;
    if (!bus) {
      bus = AU.ctx.createGain();
      bus.gain.value = 0;
      bus.connect(AU.out);
    }
    return bus;
  }

  function kick(t, vel = 0.28) {
    const C = AU.ctx, b = ensureBus(); if (!C || !b) return;
    const o = C.createOscillator(), g = C.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(132, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.11);
    g.gain.setValueAtTime(vel, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    o.connect(g); g.connect(b);
    o.start(t); o.stop(t + 0.16);
  }

  function snare(t, vel = 0.14) {
    const C = AU.ctx, b = ensureBus(); if (!C || !b || !AU.noise) return;
    const s = C.createBufferSource(); s.buffer = AU.noise;
    const fl = C.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = 1850; fl.Q.value = 0.9;
    const g = C.createGain();
    g.gain.setValueAtTime(vel, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    s.connect(fl); fl.connect(g); g.connect(b);
    s.start(t, (step * 0.13) % 0.8); s.stop(t + 0.11);
  }

  function hat(t, vel = 0.06) {
    const C = AU.ctx, b = ensureBus(); if (!C || !b || !AU.noise) return;
    const s = C.createBufferSource(); s.buffer = AU.noise;
    const fl = C.createBiquadFilter(); fl.type = 'highpass'; fl.frequency.value = 6800;
    const g = C.createGain();
    g.gain.setValueAtTime(vel, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
    s.connect(fl); fl.connect(g); g.connect(b);
    s.start(t, (step * 0.19) % 0.8); s.stop(t + 0.05);
  }

  function bassNote(t, freq, vel = 0.14) {
    const C = AU.ctx, b = ensureBus(); if (!C || !b || !freq) return;
    const o = C.createOscillator(), fl = C.createBiquadFilter(), g = C.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(freq, t);
    fl.type = 'lowpass'; fl.frequency.setValueAtTime(360 + curCharge * 480 + level * 420, t); fl.Q.value = 3.2;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + STEP_S * 1.4);
    o.connect(fl); fl.connect(g); g.connect(b);
    o.start(t); o.stop(t + STEP_S * 1.5);
  }

  function stab(t, freq, vel = 0.065) {
    const C = AU.ctx, b = ensureBus(); if (!C || !b || !freq) return;
    for (const ratio of [1, 1.498]) {
      const o = C.createOscillator(), g = C.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(freq * ratio, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vel, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
      o.connect(g); g.connect(b);
      o.start(t); o.stop(t + 0.11);
    }
  }

  function schedule() {
    if (!active || !AU.ctx) return;
    const now = AU.ctx.currentTime;
    // Skip missed beats after sleep or a long shader compile instead of playing a burst.
    if (nextNote < now) {
      const missed = Math.ceil((now - nextNote) / STEP_S);
      nextNote += missed * STEP_S;
      step += missed;
    }
    while (nextNote < now + 0.14) {
      const s = step % 16;
      if (level > 0.05) {
        if (s % 2 === 1 || level > 0.45) hat(nextNote, 0.035 + level * 0.03);
        if (BASS[s]) bassNote(nextNote, BASS[s], 0.11 + level * 0.06);
      }
      if (level > 0.35) {
        if (s === 0 || s === 6 || s === 8 || (level > 0.7 && s === 10)) kick(nextNote, 0.22 + level * 0.1);
        if (s === 4 || s === 12) snare(nextNote, 0.13 + level * 0.05);
      }
      if (level > 0.65 && STAB[s]) stab(nextNote, STAB[s], 0.055 + curHype * 0.03);
      nextNote += STEP_S;
      step++;
    }
    timer = setTimeout(schedule, 45);
  }

  function update(state, charge = 0, hype = 0) {
    const want = settings.music && !document.hidden && ['aim', 'rolling', 'ragdoll'].includes(state);
    if (!want && !active) return;
    if (!ensureBus()) return;
    curCharge = charge;
    curHype = hype;
    if (!want || AU.ctx.currentTime >= duckUntil) duckGain = 1;
    const target = duckGain * (!want ? 0 : state === 'aim' ? 0.38 : state === 'rolling' ? 0.68 : 0.88);
    if (target !== volume) {
      volume = target;
      bus.gain.setTargetAtTime(volume, AU.ctx.currentTime, 0.08);
    }
    if (!want) {
      active = false;
      clearTimeout(timer);
      return;
    }
    level = state === 'aim' ? 0.32 + charge * 0.25 : state === 'rolling' ? 0.65 : 0.95;
    if (!active) {
      active = true;
      step = 0;
      nextNote = AU.ctx.currentTime + 0.03;
      schedule();
    }
  }

  // Give exceptional hits room in the mix. Audio time stops with a suspended context.
  function duck(gain = .54, duration = .34) {
    if (!active || !settings.music || !AU.ctx) return;
    duckUntil = AU.ctx.currentTime + duration;
    duckGain = gain;
    if (volume > .5) {
      volume *= gain;
      bus.gain.setTargetAtTime(volume, AU.ctx.currentTime, .018);
    }
  }
  return { update, duck, stop() { update('title'); } };
})();
