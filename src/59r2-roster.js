// Only the chosen skin is saved. The scouting cards and their ratings are
// for show, and have no connection to physics, score, or the daily seed.
const Roster = (() => {
  const profiles = {
    zero: {
      color:'#ff663e', alias:'The Human Insurance Claim',
      bio:'Won a belt buckle at the county fair. Still wears it to every MRI.',
      traits:{Intelligence:1, Confidence:5, 'Common sense':0},
    },
    punk: {
      color:'#b0f53c', alias:'The Opening Act',
      bio:'Got kicked out of her own band for stage diving before the stage was built.',
      traits:{Volume:5, 'Crowd work':5, 'Indoor voice':0},
    },
    crew: {
      color:'#ffac29', alias:'The Safety Officer',
      bio:'Wrote the safety manual. Got volunteered to demonstrate page one.',
      traits:{Caution:5, Paperwork:5, 'Steady hands':1},
    },
    gram: {
      color:'#fa679f', alias:'The Silver Menace',
      bio:'Has a lifetime ban from bingo. The caller still flinches at B-12.',
      traits:{Temper:5, 'Purse weight':5, Patience:0},
    },
    pops: {
      color:'#50ded5', alias:'Old Man Yells at Ramp',
      bio:'Built this ramp in 1964. Has been complaining about the angle ever since.',
      traits:{Grudges:5, 'Tall tales':4, 'Knee cartilage':1},
    },
    disco: {
      color:'#b28bff', alias:'The Velvet Landing',
      bio:'Once slid across a dance floor, through a wall and straight into an encore.',
      traits:{Rhythm:5, Charm:5, Friction:1},
    },
    meshy: {
      name:'Shaggy', color:'#5ccaff', alias:'The Local Legend',
      bio:'Came for the free T-shirt. Stayed because nobody could find his ride home.',
      traits:{Nerve:4, 'Hang time':5, Planning:1},
      quote:'I got sponsored! It’s a dentist, but still.',
    },
    classic: {
      name:'Classic', color:'#ffcd35', alias:'The Original Dummy',
      bio:'The first rider to test all 206 bones. Keeps the receipts in a shoebox.',
      traits:{Experience:5, Luck:2, 'Repeat business':5},
      quote:'I got my steps in. I’d like several of them taken back out.',
    },
    patient: {
      name:'The Patient', color:'#7dedd0', alias:'The Frequent Flyer',
      bio:'Knows the night shift by name. Has a reserved spot in the ambulance.',
      traits:{Resilience:5, 'Bedside manner':3, 'Sick days left':0},
      quote:'I thought outpatient meant I could take the fun way out.',
    },
  };
  const ids = Object.keys(profiles), dialog = $('roster'), grid = $('cast-grid');
  const openButton = $('rider-change'), accept = $('cast-select'), dress = $('cast-customize');
  const hear = $('cast-hear'), status = $('cast-status'), picture = $('cast-model');
  const ctx = picture.getContext('2d'), cards = new Map();
  const poster = dialog.querySelector('.cast-poster');
  let dragStart = null, turn = 0;
  poster.onpointerdown = e => {
    if (!ready || e.button !== 0 || !e.isPrimary) return;
    e.preventDefault();
    poster.setPointerCapture(e.pointerId);
    dragStart = { x: e.clientX, angle: turn };
  };
  poster.onpointermove = e => {
    if (!dragStart || !poster.hasPointerCapture(e.pointerId)) return;
    turn = dragStart.angle + (e.clientX - dragStart.x) * 2 * Math.PI / poster.offsetWidth;
    lastDraw = 0;
  };
  poster.onlostpointercapture = () => { dragStart = null; };
  const name = id => tripoRiders[id]?.name ?? profiles[id].name;
  const line = id => riderLines[id]?.any[0] ?? profiles[id].quote;
  const locked = id => id === 'patient' && !Drill.unlockedPatient();
  let current, sequence = 0, failed = false, ready = false, drawing = false, lastDraw = 0, start = 0;
  for (const id of ids) {
    const card = document.createElement('button');
    card.type = 'button';
    card.dataset.rider = id;
    card.style.setProperty('--ink', profiles[id].color);
    // lazy: in the web build each portrait is its own file, fetched only once the lineup opens
    card.innerHTML = '<img alt="" loading="lazy"><span></span><b>'+icon('lock')+'</b>';
    card.querySelector('img').src = riderPortraits[id];
    card.querySelector('span').textContent = name(id);
    card.onfocus = () => { if (dialog.open && (UI.padMode || card.matches(':focus-visible'))) choose(id); };
    card.onclick = e => {
      if (!e.detail && current === id && !failed) {
        if (!accept.disabled) finish(true);
        return;
      }
      choose(id);
      if (!locked(id) && settings.volume && !['off','reports'].includes(settings.banter)) listen();
    };
    cards.set(id, card);
    grid.append(card);
  }

  function sync() {
    const id = settings.rider;
    openButton.querySelector('img').src = riderPortraits[id];
    openButton.style.setProperty('--ink',profiles[id].color);
    openButton.querySelector('small').textContent = name(id);
    openButton.setAttribute('aria-label', 'Rider: '+name(id)+'. Choose a rider');
  }

  function listen() {
    if (hear.getAttribute('aria-pressed') === 'true') { Banter.stopPreview(); return; }
    if (!settings.volume || ['off','reports'].includes(settings.banter)) {
      status.textContent = !settings.volume ? 'Turn up game volume in Settings to listen.' : 'Turn on spoken banter in Settings to listen.';
      return;
    }
    enableGameAudio();
    if (!AU.ctx) { status.textContent = 'Audio unavailable.'; return; }
    hear.setAttribute('aria-pressed','true');
    status.textContent = '';
    Banter.preview(ok => {
      hear.setAttribute('aria-pressed','false');
      if (ok === false) status.textContent = 'Couldn’t play the sample. Try again.';
    }, line(current));
  }
  async function choose(id) {
    if (current === id && !failed) return;
    failed = false;
    Banter.stopPreview();
    const mine = ++sequence, profile = profiles[id], blocked = locked(id);
    current = id;
    turn = 0; dragStart = null;
    ready = false;
    picture.hidden = true;
    $('cast-fallback').src = riderPortraits[id];
    dialog.style.setProperty('--ink',profile.color);
    $('cast-name').textContent = name(id);
    $('cast-alias').textContent = profile.alias;
    RiderGoals.show(id,!$('cast-tasks').hidden);
    $('cast-bio').textContent = profile.bio;
    $('cast-stars').innerHTML = Object.entries(profile.traits).map(([label,value]) =>
      '<dt>'+label+'</dt><dd><span class="vh">'+value+' out of 5</span>'+Array.from({length:5},(_,i)=>'<i class="'+(i<value?'lit':'')+'">'+icon('star')+'</i>').join('')+'</dd>').join('');
    $('cast-quote').textContent = '“'+line(id)+'”';
    hear.setAttribute('aria-label','Hear '+name(id)+'. '+line(id));
    hear.hidden = blocked;
    dress.disabled = accept.disabled = true;
    accept.textContent = blocked ? 'Locked' : 'Select rider';
    status.textContent = blocked ? 'Meet a Daily Drill target to unlock The Patient.' : '';
    for (const [key, button] of cards) button.setAttribute('aria-pressed',String(key === id));
    if (blocked) return;
    const loading = setTimeout(() => { if (sequence === mine && !status.textContent) status.textContent = 'Loading rider…'; }, 300);
    const ok = id === 'classic' || await MeshyRider.use(id);
    clearTimeout(loading);
    if (mine !== sequence) return;
    if (!ok) {
      failed = true;
      Banter.stopPreview();
      hear.hidden = true;
      status.textContent = 'Couldn’t load this rider. Pick the portrait again to retry.';
      return;
    }
    if (status.textContent === 'Loading rider…') status.textContent = '';
    MeshyRider.enable(id !== 'classic');
    Outfits.apply();
    ready = true;
    dress.disabled = accept.disabled = false;
    start = performance.now();
    lastDraw = 0;
    frame(start);
  }
  async function frame(now) {
    if (!ready || drawing || (lastDraw && (now-lastDraw < 1000/30 || (settings.motion && !MeshyRider.speaking)))) return;
    drawing = true;
    lastDraw = now;
    const token = sequence, t = settings.motion ? 0 : (now-start)/1000;
    try {
      const shot = await RiderStudio.shoot(t, -.31 + .21 * Math.sin(t * 1.1), false, turn);
      if (token !== sequence) return;
      ctx.putImageData(shot,0,0);
      picture.hidden = false;
    } catch (error) {
      // Keep the portrait and selection available if the preview cannot draw.
      if (token === sequence) { ready = false; picture.hidden = true; console.warn('Rider preview unavailable', error); }
    } finally {
      drawing = false;
      if (token !== sequence && ready) frame(performance.now());
    }
  }
  function open(id = settings.rider) {
    if (dialog.open || G.state !== 'title') return;
    Home.close();
    RiderStudio.save();
    $('cast-tasks').hidden=true;
    for (const [key, card] of cards) {
      card.classList.toggle('locked', locked(key));
      card.classList.toggle('legend',RiderGoals.rank(key)===3);
      card.setAttribute('aria-label',name(key)+(locked(key)?', locked':''));
      card.toggleAttribute('autofocus', key === id);
    }
    choose(id);
    dialog.showModal();
    cards.get(current).focus({preventScroll:true});
    dialog.scrollTop = 0;
    UI.sound('open');
  }
  async function restoreSkin() {
    const token = sequence, id = settings.rider;
    MeshyRider.enable(id !== 'classic');
    if (id !== 'classic') await MeshyRider.use(id);
    if (token !== sequence || settings.rider !== id) return;
    Outfits.apply();
    sceneDirty = true;
  }
  function finish(keep, customize = false) {
    if (!dialog.open || (keep && (accept.disabled || locked(current)))) return;
    const chosen = current;
    ++sequence;
    ready = false;
    current = null;
    Banter.stopPreview();
    RiderStudio.restore();
    dialog.close();
    if (keep && !customize) {
      $('rider-style').value = chosen;
      changeSettings();
    }
    if (keep) { Outfits.apply(); sceneDirty = true; }
    else restoreSkin();
    openButton.focus({preventScroll:true});
    // The Wardrobe works on the preview. Its gear choices are persistent as
    // usual, but the rider still needs Select when we return to the lineup.
    if (customize) {
      Gear.open(() => { updateCoursePicker(); updateSafetyGear(); sceneDirty = true; }, 'wardrobe');
      document.querySelector('.gear-shop').addEventListener('close', () => {
        if (G.state === 'title' && !Gear.isOpen()) { leaveFitting(); open(chosen); }
        else if (!dialog.open) restoreSkin();
      }, {once:true});
    } else UI.sound(keep ? 'step' : 'back');
  }
  openButton.onclick = () => open();
  $('roster-back').onclick = () => finish(false);
  dialog.oncancel = e => { e.preventDefault(); finish(false); };
  dialog.onkeydown = e => {
    e.stopPropagation();
    if (e.key.startsWith('Arrow')) {
      e.preventDefault();
      UI.move((e.key === 'ArrowRight') - (e.key === 'ArrowLeft'), (e.key === 'ArrowDown') - (e.key === 'ArrowUp'));
    }
  };
  $('cast-random').onclick = () => {
    const pool = ids.filter(id => !locked(id) && id !== current);
    choose(pool[Math.floor(Math.random() * pool.length)]);
    UI.sound('stamp');
  };
  $('cast-goals').onclick = () => RiderGoals.show(current,$('cast-tasks').hidden);
  hear.onclick = listen;
  dress.onclick = () => finish(true,true);
  accept.onclick = () => finish(true);
  function pad(pad, pressed, just) {
    UI.pad(pad, pressed, just);
    if (just(1)) finish(false);
    else if (just(0)) UI.press();
    else if (just(9)) finish(true);
  }
  return { name, sync, frame, pad, get visible() { return dialog.open; } };
})();
