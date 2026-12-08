// ================= SAMPLED SOUND EFFECTS =================
// Short recorded effects (assets/sfx, embedded by the build as base64 in #sfx-data) layered over the
// synthesized sounds above. They decode lazily once the AudioContext exists; until then every call is a no-op,
// so the game sounds exactly as it did with the synth alone.
const SFX = (() => {
  const buffers = {}, last = {}, recent = [];   // recent: the last few samples played, for tests
  let started = false;
  function load() {
    if (started || !AU.ctx) return;
    started = true;
    let data = {};
    try { data = JSON.parse(document.getElementById('sfx-data')?.textContent || '{}'); } catch {}
    for (const [name, b64] of Object.entries(data)) {
      const bin = atob(b64), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      AU.ctx.decodeAudioData(bytes.buffer).then(buffer => { buffers[name] = buffer; }, () => {});
    }
  }

  // opts: gain, rate, vary (random pitch spread), delay (s), cool (per-sample cooldown, s), dry (skip the muffle)
  function play(name, { gain = 1, rate = 1, vary = 0.06, delay = 0, cool = 0, dry = false } = {}) {
    if (!AU.ctx) return null;
    load();
    const buffer = buffers[name];
    if (!buffer) return null;
    const now = AU.ctx.currentTime;
    if (cool && now - (last[name] ?? -99) < cool) return null;
    last[name] = now;
    recent.push(name); if (recent.length > 60) recent.shift();
    const src = AU.ctx.createBufferSource(), g = AU.ctx.createGain();
    src.buffer = buffer;
    src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary);
    g.gain.value = gain;
    src.connect(g); g.connect(dry ? AU.dry : AU.out);
    src.start(now + delay);
    const length = buffer.duration / src.playbackRate.value;
    return {
      length,
      stop(fade = 0.12) {
        const t = AU.ctx.currentTime;
        g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0.0001, t + fade);
        try { src.stop(t + fade + 0.02); } catch {}
      },
    };
  }
  const any = (names, opts) => play(names[Math.floor(Math.random() * names.length)], opts);

  // One voice and one crowd reaction at a time: overlapping screams turn to mush.
  let voiceUntil = 0, crowdUntil = 0, falling = null;
  const lines = {
    vo_head: 'Ohhh… my head…', vo_arm: 'Aaah! My arm!', vo_leg: 'My leg! My leeeeg!',
    vo_back: 'Ohhh… my back… my back!', vo_breathe: 'Can’t… breathe…',
    vo_okay: 'I’m okay! …I’m okay.', vo_meant: 'Totally… meant to do that.', vo_ow: 'Ow. Ow! Ow ow ow ow OW!',
  };
  let captionTimer = 0;
  function clearCaption() {
    clearTimeout(captionTimer);
    const el = document.getElementById('voice-caption');
    el.hidden = true;
    el.textContent = '';
  }
  function voice(name, opts = {}) {
    if (!AU.ctx) return null;
    const now = AU.ctx.currentTime;
    if (now < voiceUntil && !opts.force) return null;
    if (opts.force) stopFall(0.06);
    const h = play(name, { dry: true, vary: 0.08, ...opts });
    if (h) {
      voiceUntil = now + (opts.delay ?? 0) + h.length * 0.85;
      if (lines[name] && settings.captions) {
        clearCaption();
        const el = document.getElementById('voice-caption');
        el.textContent = lines[name];
        el.hidden = false;
        captionTimer = setTimeout(clearCaption, Math.max(1400, h.length * 1000));
      }
    }
    return h;
  }
  function crowd(name, opts = {}) {
    if (!AU.ctx || AU.ctx.currentTime < crowdUntil) return null;
    const h = play(name, { dry: true, vary: 0.04, ...opts });
    if (h) { crowdUntil = AU.ctx.currentTime + (opts.delay ?? 0) + h.length * 0.9 + 1.5; if (typeof Crowd !== 'undefined') Crowd.react(name === 'cheer' ? 'cheer' : 'ooh', opts.delay ?? 0); }
    return h;
  }
  function stopFall(fade = 0.1) { if (falling) { falling.stop(fade); falling = null; } }
  // spoken lines: each one at most once per run, said after whatever the rider is already yelling
  let said = new Set(), lineTimer = 0;
  function line(name, after = 0, opts = {}) {
    if (!AU.ctx || said.has(name) || !buffers[name]) return false;
    said.add(name);
    clearTimeout(lineTimer);
    const wait = Math.max(0, voiceUntil - AU.ctx.currentTime) + after;
    lineTimer = setTimeout(() => voice(name, { gain: 0.95, vary: 0.03, force: true, ...opts }), wait * 1000);
    return true;
  }
  const PART_LINE = p => /head|neck/.test(p) ? 'vo_head' : /Arm|hand|forearm/i.test(p) ? 'vo_arm' : /thigh|shin|foot/.test(p) ? 'vo_leg'
    : /pelvis|spine|abdomen/.test(p) ? 'vo_back' : /chest/.test(p) ? 'vo_breathe' : null;

  return {
    load, play, clearCaption, recent, loaded: () => Object.keys(buffers).length,
    // a bone gives way: the snap, then (for the big ones) the scream and the crowd
    fracture(part, speed, big, xray) {
      const torso = part === 'chest' || part === 'pelvis';
      const heavy = /thigh|pelvis/.test(part);
      play(torso ? 'ribs' : 'crack1', { gain: big ? 1 : 0.7, rate: heavy ? 0.85 : 1.08, vary: 0.1 });
      if (big) play('crack2', { gain: 0.55, rate: heavy ? 0.8 : 1, delay: 0.035, vary: 0.12 });
      if (big) {
        // in the X-ray slow motion the scream drops an octave-ish with the clock
        // the scream cuts off the falling yell, but a second break inside 1.8 s only gets a grunt
        stopFall(0.05);
        const yelled = voice('scream', { cool: 1.8, rate: xray ? 0.62 : 1, gain: 0.95, delay: xray ? 0.05 : 0.08 });
        if (!yelled) voice('oof', { gain: 0.7, delay: 0.04, cool: 0.6 });
        crowd('ooh', { gain: 0.7, delay: xray ? 0.55 : 0.3 });
        // then, once the scream is out, the complaint about what just broke
        const what = PART_LINE(part); if (what) line(what, xray ? 0.9 : 0.35);
      } else if (Math.random() < 0.7) voice('oof', { gain: 0.85, delay: 0.05 });
    },
    // a heavy unbroken hit: fleshy slap, maybe a grunt
    bodyHit(speed, surfaceName, quiet) {
      if (!quiet && speed > 6.5) play('slam', { gain: clamp((speed - 5) / 8, 0.3, 1), rate: rand(0.85, 1.05), cool: 0.12 });
      if (!quiet && speed > 5.5 && Math.random() < 0.45) { if (speed > 8 && Math.random() < 0.3) line('vo_ow', 0.15); else voice('oof', { gain: 0.75 }); }
      const name = /car|bus|windshield/i.test(surfaceName) ? 'car' : /bench|pallet|box|crate/i.test(surfaceName) ? 'bench'
        : /foam|cushion|padding/i.test(surfaceName) ? 'foam' : null;
      if (name && speed > 3) play(name, { gain: clamp(speed / 10, 0.35, 1), cool: 0.18, vary: 0.1 });
    },
    cartCrash(force) { play('cart', { gain: clamp(force / 9, 0.3, 0.9), cool: 0.5, vary: 0.1 }); },
    fall() {
      stopFall(0.05);
      if (Math.random() < 0.75) { falling = voice('fall', { gain: 0.7, rate: rand(0.92, 1.1) }); }
    },
    land(speed) { if (speed > 3) stopFall(0.08); },
    stopFall,
    bulletTime(deep) { play('bullet', { gain: deep ? 0.9 : 0.6, rate: deep ? 0.85 : 1, dry: true, vary: 0, cool: 1 }); },
    spin(rate) { play('whoosh', { gain: 0.42, rate: clamp(rate, 0.75, 1.35), vary: 0.08, cool: 0.12 }); },
    knockout() { play('birds', { gain: 0.55, dry: true, cool: 3 }); line('vo_head', 0.6); },
    // the rider comes to rest: a verdict on how it went
    settle(run, knockedOut) {
      if (knockedOut) return;
      if (run.fractures === 0 && run.injuries.length <= 2) line('vo_okay', 0.2);
      else if ((run.tricks?.length || run.huck) && Math.random() < 0.6) line('vo_meant', 0.3);
      else if (run.fractures <= 3 && Math.random() < 0.7) line('vo_ow', 0.25);
    },
    cheer(gain = 0.6, delay = 0) { crowd('cheer', { gain, delay }); },
    ooh(gain = 0.6, delay = 0) { crowd('ooh', { gain, delay }); },
    reset() { clearCaption(); stopFall(0.05); voiceUntil = crowdUntil = 0; said = new Set(); clearTimeout(lineTimer); },
  };
})();
