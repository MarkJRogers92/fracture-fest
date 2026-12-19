// ================= SAMPLED SOUND EFFECTS =================
// Short recorded effects (assets/sfx, embedded by the build as base64 in #sfx-data) layered over the
// synthesized sounds above. They decode lazily once the AudioContext exists; until then every call is a no-op,
// so the game sounds exactly as it did with the synth alone.
const SFX = (() => {
  const buffers = {}, last = {}, recent = [];   // recent: the last few samples played, for tests
  let started = false, loadedRider, loadedRide, loadedBed;
  const decoding = new Set(), requested = new Map();
  function deliver(name, bytes) {
    if (buffers[name]) return Promise.resolve(true);
    if (decoding.has(name)) return Promise.resolve(false);
    decoding.add(name);
    return AU.ctx.decodeAudioData(bytes).then(buffer => {
      buffers[name] = buffer; requested.delete(name); return true;
    }, () => { requested.delete(name); return false; }).finally(() => decoding.delete(name));
  }
  function firstSounds() {
    const ride = Vehicles.current.id, bed = activeCourse.bed || '';
    const bank = castIndex.includes(settings.rider) ? 'cast_reactions' : 'rider_v1';
    return [bank, bed, 'roll_' + ride, 'hit_' + ride, 'cart', 'slam', 'crack1', 'crack2', 'ribs', 'whoosh'];
  }
  function load() {
    if (!AU.ctx) return;
    const rider = settings.rider, ride = Vehicles.current.id, bed = activeCourse.bed || '';
    if (started && rider === loadedRider && ride === loadedRide && bed === loadedBed) return;
    if (!started) { started = true; Banter.prepare(); }
    loadedRider = rider; loadedRide = ride; loadedBed = bed;
    loadSounds(deliver, [...firstSounds(), ...requested.keys()]);
  }
  function request(name) {
    if (!name || buffers[name] || Date.now() - (requested.get(name) ?? -Infinity) < 10000) return;
    requested.set(name, Date.now());
    loadSounds(deliver, [name, ...firstSounds()]);
  }
  function ready() {
    return !!AU.ctx && firstSounds().every(name => !soundList().includes(name) || !!buffers[name]);
  }

  // opts: gain, rate, vary (random pitch spread), delay (s), cool (per-sample cooldown, s), dry (skip the muffle)
  function play(name, { gain = 1, rate = 1, vary = 0.06, delay = 0, cool = 0, dry = false, cut=false, offset=0, span=0, glide=0, buffer=buffers[name] } = {}) {
    if (!AU.ctx) return null;
    load();
    if (!buffer) { request(name); return null; }
    const now = AU.ctx.currentTime;
    if (cool && now - (last[name] ?? -99) < cool) return null;
    if(!cut)last[name] = now;
    recent.push(cut ? "effort_"+name : name); if (recent.length > 60) recent.shift();
    const src = AU.ctx.createBufferSource(), g = AU.ctx.createGain();
    src.buffer = buffer;
    src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary);
    g.gain.value = gain;
    src.connect(g); g.connect(dry ? AU.dry : AU.out);
    const at=now+delay, speed=src.playbackRate.value;
    const length = (span ? Math.min(span,buffer.duration-offset) : buffer.duration)/speed;
    if(cut) {
      // A short attack and a soft tail keep cuts and early landings click-free.
      src.playbackRate.setValueAtTime(speed-glide/2,at);
      src.playbackRate.linearRampToValueAtTime(speed+glide/2,at+length);
      g.gain.setValueAtTime(0,at);
      g.gain.linearRampToValueAtTime(gain,at+.009);
      g.gain.setValueAtTime(gain,at+length-Math.min(.085,length*.3));
      g.gain.linearRampToValueAtTime(0,at+length);
      src.start(at,offset);src.stop(at+length);
    }else src.start(at);
    return {
      length, at, key:name, rate:speed,
      stop(fade = 0.12) {
        const t = AU.ctx.currentTime;
        if(t>=at+length)return;
        const level=t<at?0:g.gain.value;
        g.gain.cancelScheduledValues(t);g.gain.setValueAtTime(level,t);
        g.gain.linearRampToValueAtTime(0,Math.min(at+length,t+fade));
        try { src.stop(Math.min(at+length,t + fade + 0.02)); } catch {}
      },
    };
  }
  const any = (names, opts) => play(names[Math.floor(Math.random() * names.length)], opts);

  // One voice and one crowd reaction at a time: overlapping screams turn to mush.
  let voiceUntil = 0, crowdUntil = 0, falling = null, roll = null, bed = null;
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
  // Track the audible rider so a second reaction cannot talk over the first.
  let current = null;
  function effortClip(name, opts) {
    const h = play(name, { ...opts, dry: true, cut: true });
    if (h) {
      cutPA();
      current = h;
      voiceUntil = AU.ctx.currentTime + opts.delay + h.length;
    }
    return h;
  }
  // The original riders share one bank. Never substitute a bystander,
  // older stock yell or device voice. Each slot is from a Rider recording.
  // [source key, vowel start, vowel end, play length, gain, glide]
  const efforts = {
    hup:    ['865e684d',.695,.863,.21,.73,.06],
    grunt:  ['db6482b2',2.49,2.65,.22,.89,-.08],
    oh:     ['c9dea388',.28,.41,.24,.76,-.03],
    gasp:   ['fe0f89cf',1.60,1.74,.19,.64,.08],
    heave:  ['0be1d468',.555,.705,.24,.83,-.07],
    yip:    ['99bac62d',.30,.46,.22,.68,.05],
    holler: ['8feb9030',.192,.414,.53,1.04,.08],
    wobble: ['4f61a1a5',.25,.41,.38,.97,-.10],
    panic:  ['6cc87b86',.13,.31,.43,1.02,.06],
    yelp:   ['3aa3b731',.31,.445,.28,1.05,.04],
    moan:   ['3aad4908',1.665,1.915,.43,.91,-.08],
    groan:  ['3f2e8c5d',1.15,1.345,.32,.92,-.09],
    howl:   ['8cada690',.565,.695,.31,1.14,-.07],
    drop:   ['675d0215',1.26,1.46,.47,1.02,-.12],
  };
  const effortIds = Object.keys(efforts);
  const pools = {
    launch:['hup','oh','gasp','heave','yip'],
    bail:['holler','yelp','wobble','panic','howl'],
    drop:['drop','panic','wobble','yelp','holler'],
    rebound:['yip','heave','oh','hup'],
    bump:['grunt','groan','moan','yelp'],
    impact:['howl','yelp','groan','wobble']
  };
  // cast_reactions.mp3 holds eight 0.9 s slots per rider in this fixed order.
  // Three bumps, two heavy hits, a bail, a long fall and a rebound.
  const castIndex = ['zero','punk','crew','gram','pops','disco'];
  const castSpans = [.40,.45,.42,.61,.67,.65,.81,.47];
  const castPools = {
    launch:[0,2,7], bail:[5,6], drop:[6,5], rebound:[7,0],
    bump:[0,1,2], impact:[3,4]
  };
  // Least recently heard first, with random tie breaks. Retry resets the
  // flight but retains these histories. Sound variation never uses runRandom.
  const used={}, prior={}, reactions=[];
  let serial=0, latest='', inFlight=false, bounced=false, lastBig=-99, lastBump=-99;
  function effort(kind, pitch=1, strength=1, delay=0){
    const ctx=AU.ctx;
    if(!ctx || ctx.state==='suspended'||settings.reactions==='off'||!settings.volume||
       (settings.reactions==='light'&&['launch','drop','bump'].includes(kind)))return;
    const now=ctx.currentTime;
    if(now<voiceUntil||kind==='bump'&&now-lastBump<.85)return;
    const row=castIndex.indexOf(settings.rider), cast=row>=0;
    const bank=cast?'cast_reactions':'rider_v1';
    if(!buffers[bank]){request(bank);return;}
    const pool=(cast?castPools:pools)[kind];
    const source=id=>cast ? settings.rider+'-'+id : efforts[id][0];
    // Prefer a fresh sound across events, even if that means using the same
    // bail as last run after a completely different falling yell.
    const valid=pool.filter(id=>source(id)!==prior[kind]&&source(id)!==latest);
    const choices=valid.length?valid:pool.filter(id=>source(id)!==latest);
    if(!choices.length)return;
    const spaced=choices.filter(id=>serial-(used[source(id)]??-9)>=2);
    const available=spaced.length?spaced:choices;
    const age=id=>used[kind+source(id)]||0, oldest=Math.min(...available.map(age));
    const fresh=available.filter(id=>age(id)===oldest);
    const id=fresh[Math.floor(Math.random()*fresh.length)], name=source(id);
    const span=cast?castSpans[id]:efforts[id][3];
    const offset=cast?(row*8+id)*.9:launchCalls.length*1.6+effortIds.indexOf(id)*.6;
    if (cast && offset + span > buffers[bank].duration) return;
    const level = cast ? (kind === 'bump' ? .78 : .94) : efforts[id][4];
    const h=effortClip(bank,{offset,span,glide:cast?0:efforts[id][5],delay,
      rate:pitch,gain:level*strength,vary:.018});
    if(!h)return;
    used[name]=used[kind+name]=++serial;prior[kind]=latest=name;
    if(kind==='impact')lastBig=now;
    if(kind==='bump')lastBump=now;
    if(['launch','bail','drop','rebound'].includes(kind))falling=h;
    reactions.push([kind,id,name]);if(reactions.length>32)reactions.shift();
    return h;
  }
  // [source key, in, out, role, caption]. See tools/audio/launch.py.
  const launchCalls = [
    ["915106c3", 2.26, 3.47, "Rider", "Big mistake."],
    ["b6c9f04a", 0, 1.53, "Rider", "I have a coupon for this."],
    ["fa78ffdb", 1.55, 2.16, "Rider", "Great."],
    ["d775bdb8", 0, 1.22, "Rider", "I got sponsored!"],
    ["24b19948", 2.57, 3.88, "Rider", "Is that a bad sign?"],
    ["f58c7a03", 0, 1.43, "Rider", "I’m on a first date."],
    ["c508a10d", 0, 0.91, "Rider", "Look at that."],
    ["16f075d2", 1.76, 2.65, "Rider", "Give me a second."],
    ["3183ea37", 2.23, 3.65, "Rider", "Tell me we’ve got time."],
    ["f1dc6e81", 1.87, 3.12, "Rider", "Everybody look away."],
    ["4005d540", 1.48, 3.06, "Rider", "You’ll love the after."],
    ["3cc28ecb", 0, 1.51, "Rider", "Never doubted myself."],
    ["6fc08767", 0, 1.27, "Rider", "I see two of you."],
    ["05b169ff", 3.03, 4.26, "Rider", "I don’t care for that."],
    ["6644977a", 3.38, 4.59, "Rider", "Somebody write that down."],
    ["cdc9e2c5", 0, 1.59, "Rider", "I said I was done."]
  ];
  let callGap = 0, lastCall = null;
  const launchKey = 'ff-launch-v1';
  let callHistory = [];
  try {
    const saved = JSON.parse(localStorage.getItem(launchKey));
    if (Array.isArray(saved)) callHistory = [...new Set(saved.filter(key => launchCalls.some(c => c[0] === key)))];
  } catch {}
  function launchVoice() {
    if (!talking() || settings.reactions !== 'full' || !settings.volume ||
        AU.ctx?.state !== 'running' || AU.ctx.currentTime < voiceUntil) return false;
    if (riderLines[settings.rider]) {
      const { text, key, buffer, yell } = Banter.launch();
      if (!buffer && !settings.captions) return false;
      cutPA();
      if (buffer) {
        current = lastCall = play(key, { buffer, dry:true, cut:true, vary:0, gain:yell ? .74 : .84 });
        voiceUntil = AU.ctx.currentTime + current.length;
      }
      caption(text, buffer?.duration ?? 1.4);
      Banter.reserve(key);
      if (buffer) {
        reactions.push(['launch',key,tripoRiders[settings.rider].name]);
        if (reactions.length > 32) reactions.shift();
      }
      return true;
    }
    if (callGap > 0) { callGap--; return false; }
    if (!buffers.rider_v1) { request('rider_v1'); return false; }
    // On a new cycle exclude the last line, even after a reload.
    const last = callHistory.at(-1);
    if (callHistory.length === launchCalls.length) callHistory = [];
    const deck = launchCalls.filter(c => !callHistory.includes(c[0]) && c[0] !== last);
    const call = deck[Math.floor(Math.random()*deck.length)];
    const [key, start, end, speaker, text] = call;
    const h = play('rider_v1', { dry:true, cut:true, offset:launchCalls.indexOf(call)*1.6,
      span:end-start, gain:.84, vary:.015 });
    if (!h) return false;
    cutPA();
    // The bank plays an excerpt. The mouth cues use the source recording's clock.
    h.key = key;
    h.cueOffset = start;
    current = lastCall = h;
    voiceUntil = AU.ctx.currentTime + h.length;
    caption(text, h.length);
    callGap = 1 + Math.floor(Math.random()*3);
    callHistory = callHistory.filter(k => k !== key).slice(1-launchCalls.length);
    callHistory.push(key);
    try { localStorage.setItem(launchKey, JSON.stringify(callHistory)); } catch {}
    Banter.reserve(key);
    reactions.push(['launch',key,speaker]); if (reactions.length > 32) reactions.shift();
    return true;
  }
  function stopCall() {
    if (!lastCall) return;
    if (current === lastCall) {
      current.stop(.04); current = null; voiceUntil = 0; clearCaption();
    }
    lastCall = null;
  }
  function takeoff(charge){
    inFlight=bounced=false;
    if (launchVoice()) return;
    effort('launch',.98+.04*charge,.74+.26*charge);
  }
  function descend(air,vy){
    if(!inFlight||air<.65||vy> -2.8||!AU.ctx||AU.ctx.currentTime<voiceUntil+.14)return;
    inFlight=false;
    effort('drop',vy< -9?1.025:.98);
  }
  function rebound(){
    if(bounced)return;
    bounced=true;inFlight=false;
    // An existing spoken line or major injury takes priority.
    if(falling)stopFall(.04);
    effort('rebound',1.04,1,.045);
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
    current?.stop(0.05); current = falling = lastCall = null;
    voiceUntil = 0;inFlight=bounced=false;
    cutPA(); clearCaption();
  }
  function landingCaption(text, duration) {
    cutPA();
    caption(text, duration);
  }

  return {
    takeoff,descend,rebound,reactions,landingCaption,stopCall,
    get speaking() { return lastCall && current===lastCall && AU.ctx.currentTime < lastCall.at+lastCall.length ? lastCall : null; },
    voiceBusy: () => AU.ctx && AU.ctx.currentTime < voiceUntil,
    load, ready, play, clearCaption, endLines, recent, loaded: () => Object.keys(buffers).length,
    banterChanged() {
      if (!talking()) endLines();
      if(settings.reactions!=='full'||!settings.volume)stopCall();
      if(settings.reactions==='off')stopFall(.045);
      Banter.prepare();
    },
    // a bone gives way: the snap, then (for the big ones) the scream and the crowd
    fracture(part, speed, big, xray) {
      const torso = part === 'chest' || part === 'pelvis';
      const heavy = /thigh|pelvis/.test(part);
      play(torso ? 'ribs' : 'crack1', { gain: big ? 1 : 0.7, rate: heavy ? 0.85 : 1.08, vary: 0.1 });
      if (big) play('crack2', { gain: 0.55, rate: heavy ? 0.8 : 1, delay: 0.035, vary: 0.12 });
      stopCall();
      if (big) {
        // the scream cuts off the falling yell, but a second break inside 4 s only gets a grunt
        stopFall(0.05);
        if(AU.ctx && AU.ctx.currentTime-lastBig>=4)effort('impact',xray ? .95 : 1,1,xray ? .05 : .08);
        else effort('bump',.96,.83,.05);
      } else if (Math.random() < 0.7) effort('bump',1,1,.05);
    },
    // a heavy unbroken hit: fleshy slap, maybe a grunt
    bodyHit(speed, surfaceName, quiet) {
      if (!quiet && speed > 6.5) play('slam', { gain: clamp((speed - 5) / 8, 0.3, 1), rate: rand(0.85, 1.05), cool: 0.12 });
      if (!quiet && speed > 5.5 && Math.random() < 0.36) effort('bump',1,.88);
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
      load();
      const name = 'roll_' + id;
      if (roll && (roll.name !== name || level <= 0.001)) {
        const t = AU.ctx.currentTime, old = roll; roll = null;
        old.g.gain.cancelScheduledValues(t); old.g.gain.setTargetAtTime(0, t, 0.06);
        try { old.src.stop(t + 0.4); } catch {}
      }
      if (level <= 0.001) return;
      load();
      if (!buffers[name]) { request(name); return; }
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
      if (!buffers[name]) { request(name); return; }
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
      if (!AU.ctx || !talking() || Banter.landingActive() || G.state === 'report' || AU.ctx.currentTime < voiceUntil) return null;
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
    fall(perfect=false) {
      stopFall(0.035);inFlight=true;
      effort('bail',perfect ? 1.025 : .98,1,.038);
    },
    land(speed) { if (speed > 3) {inFlight=false;stopFall(.04)} },
    stopFall,
    bulletTime(deep) { play('bullet', { gain: deep ? 0.9 : 0.6, rate: deep ? 0.85 : 1, dry: true, vary: 0, cool: 1 }); },
    spin(rate) { play('whoosh', { gain: 0.42, rate: clamp(rate, 0.75, 1.35), vary: 0.08, cool: 0.12 }); },
    knockout() { stopCall(); stopFall(0.05); play('birds', { gain: 0.55, dry: true, cool: 3 }); },
    settle(run, knockedOut) {
      if (!knockedOut) Banter.landing(run);
    },
    cheer(gain = 0.6, delay = 0) { crowd('cheer', { gain, delay }); },
    ooh(gain = 0.6, delay = 0) { crowd('ooh', { gain, delay }); },
    reset() { endLines(); Banter.stop(); crowdUntil = 0; },
  };
})();
