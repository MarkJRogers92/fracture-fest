// ================= GUIDED TUTORIAL =================
// A first run in two parts. Crash Arcade on the Civic Center Steps: charge and launch, bail at the lip, flip in
// the air, score the damage. Then Safety Trials: launch at the landing and brace as the ring closes. At each step
// the clock slows almost to a stop and a card says what to press; doing it lets time run again.
const Tutorial = (() => {
  const KEY = 'ff-tutorial-v1';
  const TOTAL = 7;
  const CARDS = {
    charge: { n: 1, title: 'Charge and launch', body: k => `Hold <kbd>${k.charge}</kbd> to build power. Release to launch.` },
    bail: { n: 2, title: 'Bail now!', body: k => `${simpleArcade() ? 'Hold' : 'Press'} <kbd>${k.bail}</kbd> as the lip turns orange for extra height.`, slow: 0.04 },
    flip: { n: 3, title: 'Flip it', body: k => simpleArcade() ? `Hold <kbd>${k.bail}</kbd> and ${k.steer} to flip. Release <kbd>${k.bail}</kbd> to pose.` : `Hold <kbd>${k.flail}</kbd> and ${k.steer} to flip or twist.`, slow: 0.06 },
    crash: { n: 4, title: 'Score the damage', body: () => 'Every break scores. Bigger hits, tricks and a loud crowd multiply it.' },
    aim2: { n: 5, title: 'Safety Trials', body: k => `Aim at the ✚ over the blue mat. Hold <kbd>${k.push}</kbd> and release in the gold band to roll the cart. The top step throws you out automatically.` },
    tip: { n: 6, title: 'Feet down', body: k => `You are tumbling forward. ${k.tip} to tip back and get your feet under you.`, slow: 0.07 },
    brace: { n: 7, title: 'Brace!', body: k => `The ring is closing on your landing. Hold <kbd>${k.brace}</kbd> now to brace.`, slow: 0.05 },
    done: { title: 'Certified reckless', body: () => 'Tutorial complete. Pick any course or try a contract.' },
  };
  function inputDevice() { return UI.padMode ? 'pad' : coarsePointer.matches ? 'touch' : 'keys'; }
  const prompts = {
    pad: { charge: 'A', push: 'A', bail: 'A', flail: 'A', brace: 'A', brake: 'LT', steer: 'move the left stick', tip: 'Pull the left stick back' },
    touch: { charge: 'Charge', push: 'Push', bail: 'Bail', flail: 'Flail', brace: 'Brace', brake: 'Brake', steer: 'press a direction button', tip: 'Hold ↓' },
    get keys() {
      const action=Bindings.label('Space');
      return { charge:action, push:action, bail:action, flail:action, brace:action, brake:Bindings.label('ShiftLeft'),
        steer:'press an arrow key or '+['KeyW','KeyA','KeyS','KeyD'].map(Bindings.label).join(''), tip:'Hold <kbd>↓</kbd>' };
    },
  };
  let tipShown = false, active = false, step = '', device = '', scale = 1, shownT = 0, hideT = 0, card = null;
  let normalSpeed = false, trainingRules = false, returnTo = null;
  function progress() { try { return localStorage.getItem(KEY); } catch { return null; } }
  function save(value) { try { localStorage.setItem(KEY, value); } catch {} }
  function canContinue() { return active && CARDS[step]?.slow && shownT >= 2.5 && !normalSpeed; }
  function resumeSpeed() {
    if (!canContinue()) return;
    normalSpeed = true; scale = 1;
    card.querySelector('.tut-speed').hidden = true;
    canvas.focus({ preventScroll: true });
  }
  function build() {
    card = document.createElement('aside');
    card.id = 'tutorial-card'; card.hidden = true;
    card.setAttribute('role', 'status'); card.setAttribute('aria-live', 'polite');
    card.innerHTML = `<div class="tut-top"><span class="tut-step"></span><button type="button" class="tut-skip" data-silent>Skip tutorial</button></div>
      <h3></h3><p></p><button type="button" class="quiet tut-speed" hidden>Continue at normal speed</button><div class="tut-actions"></div>`;
    card.querySelector('.tut-skip').onclick = () => { UI.sound('back'); finish(false); };
    card.querySelector('.tut-speed').onclick = resumeSpeed;
    document.body.append(card);
  }
  function show(id, actions = '') {
    if (!card) build();
    const c = CARDS[id];
    step = id; shownT = 0; hideT = 0; normalSpeed = false;
    device = inputDevice();
    card.querySelector('.tut-speed').hidden = true;
    card.querySelector('.tut-step').textContent = c.n ? `Tutorial · ${c.n} of ${TOTAL}` : 'Tutorial';
    card.querySelector('h3').textContent = c.title;
    card.querySelector('p').innerHTML = c.body(prompts[device]);
    card.querySelector('.tut-actions').innerHTML = actions;
    card.classList.toggle('modal', Boolean(actions));
    card.classList.toggle('urgent', Boolean(c.slow));
    card.classList.toggle('pad', UI.padMode);
    card.hidden = false;
    card.classList.remove('in'); void card.offsetWidth; card.classList.add('in');
    UI.sound('step');
    if (actions) {
      $('report').inert = true;
      card.querySelector('[data-pad-default]').focus({ preventScroll: true });
    }
  }
  function hide(next) {
    if (card) {
      const blocked = card.classList.contains('modal');
      card.hidden = true; card.classList.remove('modal');
      if (blocked && !$('report').classList.contains('hidden')) {
        $('report').inert = false;
        $('againbtn')?.focus({ preventScroll: true });
      }
    }
    step = next;
  }

  function start(force = false) {
    if (active || (!force && progress() === 'done')) return false;
    returnTo = Career.viewing ? beforeCareer : { mode, ride: Vehicles.current.id, course: activeCourse.id };
    beforeCareer = null;
    Daily.end(); Iron.end(); Drill.end(); Career.leave(); Career.viewing = false;
    active = true;
    const target = isSafety() || progress() === 'safety' ? 'safety' : 'arcade';
    if (mode !== target) chooseMode(target);
    if (Vehicles.current.id !== 'cart') chooseRide('cart', false);
    if (activeCourse.id !== 'plaza') chooseCourse('plaza', true, false);
    showLayer('title', false);
    startRun();
    return true;
  }
  function finish(completed = true, later = false) {
    const hadFocus = card?.contains(document.activeElement);
    active = false; scale = 1;
    save(later ? 'safety' : 'done');
    hide('');
    if (completed) { show('done'); hideT = 4.5; }
    else if (hadFocus && isDriving()) canvas.focus({ preventScroll: true });
  }
  function onStart() {
    if (step === 'done') hide('');
    if (!active) {
      if (trainingRules && !Career.active && !Daily.active) Mutators.force(null);
      trainingRules = false;
      return;
    }
    hide('');
    Mutators.force([]); trainingRules = true;
    show(isSafety() ? 'aim2' : 'charge');
  }
  function leave() {
    if (active) finish(false);
    hide(''); trainingRules = false;
    const previous = returnTo; returnTo = null;
    return previous;
  }
  function nextPart() {
    save('safety');
    chooseMode('safety'); chooseCourse('plaza', true, false);
    startRun();
  }
  const steering = () => Math.abs(steerInput()) > 0.3 || Math.abs(foreAftInput()) > 0.3;

  function update(dt) {
    if (!active) {
      if (step === 'done' && (hideT -= dt) <= 0) hide('');
      scale = 1; return;
    }
    shownT += dt;
    const c = CARDS[step];
    if (c && inputDevice() !== device) {
      device = inputDevice();
      card.querySelector('p').innerHTML = c.body(prompts[device]);
    }
    if (canContinue() && card.querySelector('.tut-speed').hidden) {
      const button = card.querySelector('.tut-speed');
      button.textContent = device === 'pad' ? 'X · Continue at normal speed' : 'Continue at normal speed';
      button.hidden = false;
    }
    let want = 1;
    switch (step) {
      case 'charge': if (G.state === 'rolling') hide('roll'); break;
      case 'roll':
        if (!G.riderAttached) hide('flipWait');
        else if (G.state === 'rolling' && canHuck(cartBody.translation())) show('bail');
        break;
      case 'bail':
        want = CARDS.bail.slow;
        if (G.bailQueued || !G.riderAttached) { hide('flipWait'); want = 1; }
        else if (G.state === 'settle' || G.state === 'report') { show('crash'); want = 1; }
        break;
      case 'flipWait':
        if (Aerial.airborne() && G.state === 'ragdoll') show('flip');
        else if (G.state === 'settle' || G.state === 'report') show('crash');
        break;
      case 'flip':
        want = CARDS.flip.slow;
        if ((G.actionHeld && steering()) || (shownT > 0.25 && !Aerial.airborne())) { hide('air'); want = 1; }
        break;
      case 'air': if (G.state === 'settle' || G.state === 'report') show('crash'); break;
      case 'crash':
        if (G.state === 'report' && !Replay.active && shownT > 0.4) {
          show('crash', '<button type="button" class="btn" id="tut-next" data-pad-default>Next: Safety Trials</button><button type="button" class="quiet" id="tut-later">Finish later</button>');
          step = 'part2';
          $('tut-next').onclick = () => { hide('aim2'); nextPart(); };
          $('tut-later').onclick = () => finish(false, true);
        }
        break;
      case 'part2': if (G.state !== 'report') { if (isSafety()) show('aim2'); else finish(false); } break;
      case 'aim2': if (G.state === 'rolling') { tipShown = false; hide('fall'); } break;
      case 'fall':
        if (isSafety() && G.state === 'ragdoll' && Aerial.airborne() && Aerial.landIn() < 0.6) show('brace');
        else if (isSafety() && G.state === 'ragdoll' && Aerial.airborne() && !tipShown && G.releaseT > 0.12) { tipShown = true; show('tip'); }
        else if (G.state === 'settle' || G.state === 'report') finish();
        break;
      case 'tip':
        want = CARDS.tip.slow;
        if (Aerial.tipping() || shownT > 3) { hide('fall'); want = 1; }
        else if (!Aerial.airborne() || Aerial.landIn() < 0.6) hide('fall');
        break;
      case 'brace':
        want = CARDS.brace.slow;
        if (G.wantsBrace || G.braced || (shownT > 0.25 && !Aerial.airborne())) { hide('land'); want = 1; }
        break;
      case 'land': if (G.state === 'settle' || G.state === 'report') finish(); break;

    }
    // ease into the slow-down so it reads as the clock winding down, and snap back once the player acts
    if (normalSpeed) want = 1;
    scale = want < scale ? damp(scale, want, 9, dt) : want;
  }
  return {
    start, onStart, update, finish, leave, canContinue, resumeSpeed,
    get unseen() { return !progress(); },
    pendingSafety: () => progress() === 'safety',
    shouldStart: () => new URLSearchParams(location.search).has('tutorial') && !active && progress() !== 'done',
    get active() { return active && step !== 'done'; },
    scale: () => scale,
    blocking: () => Boolean(card && !card.hidden && card.classList.contains('modal')),
  };
})();
