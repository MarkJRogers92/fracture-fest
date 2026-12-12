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
    loadSounds((name, bytes) => AU.ctx.decodeAudioData(bytes).then(buffer => { buffers[name] = buffer; }, () => {}));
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
  let voiceUntil = 0, crowdUntil = 0, falling = null, roll = null, bed = null;
  const lines = {
    vo_head: 'Ohhh… my head…', vo_arm: 'Aaah! My arm!', vo_leg: 'My leg! My leeeeg!',
    vo_back: 'Ohhh… my back… my back!', vo_breathe: 'Can’t… breathe…',
    vo_okay: 'I’m okay! …I’m okay.', vo_meant: 'Totally… meant to do that.', vo_ow: 'Ow. Ow! Ow ow ow ow OW!',
    vo_wagon: 'Are we there yet?!', vo_chair: 'This is NOT ergonomic!', vo_gurney: 'I said I was FINE!',
  };
  // the mall's speakers, read out after some of their chimes
  const PA = {
    pa_aisle: 'Attention shoppers: clean-up on aisle five.',
    pa_cart: 'Will the owner of a red shopping cart please report to the security desk.',
    pa_escalator: 'Reminder: please do not ride the escalator in a shopping cart. Thank you.',
    pa_sale: 'Final sale, today only. Everything must go… including, apparently, that shopper.',
    pa_paramedic: 'Paramedic to the fountain, please. Paramedic to the fountain.',
  };
  let captionTimer = 0, paQueue = [], paLast = '', announcement = null;
  const talking = () => !['off', 'reports'].includes(settings.banter);
  function cutPA() {
    if (announcement) { announcement.stop(0.06); announcement = null; clearCaption(); }
  }
  function clearCaption() {
    clearTimeout(captionTimer);
    const el = document.getElementById('voice-caption');
    el.hidden = true;
    el.textContent = '';
  }
  function caption(text, seconds) {
    if (!settings.captions) return;
    clearCaption();
    const el = document.getElementById('voice-caption');
    el.textContent = text;
    el.hidden = false;
    captionTimer = setTimeout(clearCaption, Math.max(1400, seconds * 1000));
  }
  // The sample library is small. Keep the history across Retry, count only
  // lines actually played, and let some runs go by without a spoken line.
  const heard = new Map();
  let attempt = 0, spoken = 0, current = null, lineTimer = 0;
  const canSay = name => talking() && spoken < 2 && buffers[name] &&
    attempt - (heard.get(name) ?? -10) >= 4 && AU.ctx.currentTime - (last[name] ?? -99) >= 35;
  function voice(name, opts = {}) {
    if (!AU.ctx || (lines[name] && !canSay(name))) return null;
    const now = AU.ctx.currentTime;
    if (now < voiceUntil && !opts.force) return null;
    const h = play(name, { dry: true, vary: 0.08, ...opts });
    if (h) {
      cutPA();
      if (opts.force) { current?.stop(0.06); falling = null; }
      current = h;
      voiceUntil = now + (opts.delay ?? 0) + h.length;
      if (lines[name]) { heard.set(name, attempt); spoken++; caption(lines[name], h.length); }
    }
    return h;
  }
  function crowd(name, opts = {}) {
    if (!AU.ctx || AU.ctx.currentTime < crowdUntil) return null;
    const h = play(name, { dry: true, vary: 0.04, ...opts });
    if (h) { crowdUntil = AU.ctx.currentTime + (opts.delay ?? 0) + h.length * 0.9 + 1.5; if (typeof Crowd !== 'undefined') Crowd.react(name === 'cheer' ? 'cheer' : 'ooh', opts.delay ?? 0); }
    return h;
  }
  function stopFall(fade = 0.1) {
    if (falling) {
      falling.stop(fade);
      if (current === falling) { current = null; voiceUntil = 0; }
      falling = null;
    }
  }
  function endLines() {
    clearTimeout(lineTimer);
    current?.stop(0.05); current = falling = null;
    voiceUntil = 0;
    cutPA(); clearCaption();
  }
  function line(name, after = 0, opts = {}) {
    if (!AU.ctx || !canSay(name)) return false;
    clearTimeout(lineTimer);
    const wait = Math.max(0, voiceUntil - AU.ctx.currentTime) + after;
    lineTimer = setTimeout(() => {
      if (G.state !== 'title' && G.state !== 'report' && AU.ctx.state !== 'suspended')
        voice(name, { gain: 0.95, vary: 0.03, ...opts });
    }, wait * 1000);
    return true;
  }
  const PART_LINE = p => /head|neck/.test(p) ? 'vo_head' : /Arm|hand|forearm/i.test(p) ? 'vo_arm' : /thigh|shin|foot/.test(p) ? 'vo_leg'
    : /pelvis|spine|abdomen/.test(p) ? 'vo_back' : /chest/.test(p) ? 'vo_breathe' : null;

  return {
    load, play, clearCaption, endLines, recent, loaded: () => Object.keys(buffers).length,
    banterChanged() {
      if (!talking()) endLines();
      Banter.prepare();
    },
    // a bone gives way: the snap, then (for the big ones) the scream and the crowd
    fracture(part, speed, big, xray) {
      const torso = part === 'chest' || part === 'pelvis';
      const heavy = /thigh|pelvis/.test(part);
      play(torso ? 'ribs' : 'crack1', { gain: big ? 1 : 0.7, rate: heavy ? 0.85 : 1.08, vary: 0.1 });
      if (big) play('crack2', { gain: 0.55, rate: heavy ? 0.8 : 1, delay: 0.035, vary: 0.12 });
      if (big) {
        // in the X-ray slow motion the scream drops an octave-ish with the clock
        // the scream cuts off the falling yell, but a second break inside 4 s only gets a grunt
        stopFall(0.05);
        const yelled = voice('scream', { cool: 4, rate: xray ? 0.62 : 1, gain: 0.95, delay: xray ? 0.05 : 0.08 });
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
    // each ride crashes with its own hit (tin wagon, plastic chair, steel gurney); the cart and the chair-on-wheels share 'cart'
    cartCrash(force) { play(buffers['hit_' + Vehicles.current.id] ? 'hit_' + Vehicles.current.id : 'cart', { gain: clamp(force / 9, 0.3, 0.9), cool: 0.5, vary: 0.1 }); },
    // the ride's own rolling sound, a seamless loop held at a level and pitch set each frame (rides without one stay on the synth rattle)
    hasRoll: id => Boolean(buffers['roll_' + id]),
    rideRoll(id, level, rate = 1) {
      if (!AU.ctx) return;
      const name = 'roll_' + id;
      if (roll && (roll.name !== name || level <= 0.001)) {
        const t = AU.ctx.currentTime, old = roll; roll = null;
        old.g.gain.cancelScheduledValues(t); old.g.gain.setTargetAtTime(0, t, 0.06);
        try { old.src.stop(t + 0.4); } catch {}
      }
      if (level <= 0.001) return;
      load();
      if (!buffers[name]) return;
      const t = AU.ctx.currentTime;
      if (!roll) {
        const src = AU.ctx.createBufferSource(), g = AU.ctx.createGain();
        src.buffer = buffers[name]; src.loop = true; g.gain.value = 0;
        src.connect(g); g.connect(AU.out);
        src.start(t, Math.random() * buffers[name].duration);
        roll = { name, src, g };
        recent.push(name); if (recent.length > 60) recent.shift();
      }
      roll.g.gain.setTargetAtTime(level, t, 0.05);
      roll.src.playbackRate.setTargetAtTime(rate, t, 0.1);
    },
    rolling: () => roll?.name ?? '',
    // a course's background loop (the mall's escalator hum and far-off shoppers): held at a level while the course is
    // picked, faded out when another is. An empty name means none.
    bed(name, level) {
      if (!AU.ctx) return;
      if (bed && bed.name !== name) {
        cutPA();
        const t = AU.ctx.currentTime, old = bed; bed = null;
        old.g.gain.cancelScheduledValues(t); old.g.gain.setTargetAtTime(0, t, 0.3);
        try { old.src.stop(t + 2); } catch {}
      }
      if (!name) return;
      load();
      if (!buffers[name]) return;
      const t = AU.ctx.currentTime;
      if (!bed) {
        const src = AU.ctx.createBufferSource(), g = AU.ctx.createGain();
        src.buffer = buffers[name]; src.loop = true; g.gain.value = 0;
        src.connect(g); g.connect(AU.out);
        src.start(t, Math.random() * buffers[name].duration);
        bed = { name, src, g };
        recent.push(name); if (recent.length > 60) recent.shift();
      }
      bed.g.gain.setTargetAtTime(level, t, 0.6);
    },
    bedPlaying: () => bed?.name ?? '',
    // a PA announcement: every line once, in a shuffled order, before any repeats. It waits for the next chime rather
    // than talk over the rider, and the rider can still yell over it.
    announce() {
      if (!AU.ctx || !talking() || G.state === 'report' || AU.ctx.currentTime < voiceUntil) return null;
      if (!paQueue.length) {
        paQueue = Object.keys(PA).filter(n => buffers[n]);
        for (let i = paQueue.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [paQueue[i], paQueue[j]] = [paQueue[j], paQueue[i]];
        }
        if (paQueue.length > 1 && paQueue.at(-1) === paLast) paQueue.unshift(paQueue.pop());
      }
      const name = paQueue.pop();
      const h = name && play(name, { gain: 0.5, vary: 0 });
      // captioned during play; on the title the menus own the screen, so there it is heard only
      if (h) { cutPA(); announcement = h; paLast = name; if (G.state !== 'title') caption('PA: ' + PA[name], h.length); }
      return h ?? null;
    },
    fall() {
      stopFall(0.05);
      // The ride-specific first-fall complaint also observes the retry cooldown.
      const ride = 'vo_' + Vehicles.current.id;
      if (buffers[ride] && voice(ride, { gain: 0.95, vary: 0.03, force: true })) return;
      if (Math.random() < 0.6) falling = voice('fall', { gain: 0.7, rate: rand(0.92, 1.1), cool: 7 });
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
    reset() { endLines(); Banter.stop(); crowdUntil = spoken = 0; attempt++; },
  };
})();
