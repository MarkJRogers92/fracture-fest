// ================= GUIDED TUTORIAL =================
// A first run in two parts. Crash Arcade on the Civic Center Steps: charge and launch, bail at the lip, flip in
// the air, score the damage. Then Safety Trials: launch at the landing and brace before touchdown. At each step
// the clock slows almost to a stop and a card says what to press; doing it lets time run again.
const Tutorial = (() => {
  const KEY = 'ff-tutorial-v1';
  const RETURNING = ['ff-best-v2', 'ff-course-records-v1', 'ff-safety-records-v1', 'ff-ghost-v1'];
  const TOTAL = 6;
  const CARDS = {
    charge: { n: 1, title: 'Charge and launch', body: 'Hold <kbd>Space</kbd> to charge the push. Let go to launch. <span class="tut-pad">Controller: hold <kbd>A</kbd>.</span>' },
    bail: { n: 2, title: 'Bail now!', body: 'The lip is lit. Press <kbd>Space</kbd> to bail and huck yourself off the top step. <span class="tut-pad">Controller: <kbd>A</kbd>.</span>', slow: 0.04 },
    flip: { n: 3, title: 'Flip it', body: 'Keep <kbd>Space</kbd> held and press an <kbd>arrow</kbd> to flip or twist. Tricks multiply your score. <span class="tut-pad">Controller: hold <kbd>A</kbd> + stick.</span>', slow: 0.06 },
    crash: { n: 4, title: 'Score the damage', body: 'Every bone you break scores. Bigger hits, tricks and a loud crowd multiply it.' },
    aim2: { n: 5, title: 'Safety Trials', body: 'Now the opposite: land in one piece. Aim at the green marker and launch. Arrows steer, <kbd>Shift</kbd> brakes.' },
    brace: { n: 6, title: 'Brace!', body: 'Hold <kbd>Space</kbd> just before you land to brace. Add an <kbd>arrow</kbd> to turn your feet under you. <span class="tut-pad">Controller: hold <kbd>A</kbd>.</span>', slow: 0.05 },
    done: { title: 'Certified reckless', body: 'Tutorial done. Pick any course, try both modes, and chase the medals. You can replay this from the pause menu.' },
  };
  let active = false, step = '', scale = 1, shownT = 0, hideT = 0, card = null;
  const done = () => { try { return localStorage.getItem(KEY) === 'done'; } catch { return true; } };
  const save = () => { try { localStorage.setItem(KEY, 'done'); } catch {} };
  // automated test runs skip the first-run tutorial unless the address asks for it
  const automated = () => (navigator.webdriver || /[?&]nointro\b/.test(location.search)) && !/[?&]tutorial\b/.test(location.search);
  const returning = () => { if (automated()) return true; try { return RETURNING.some(key => localStorage.getItem(key)); } catch { return true; } };

  function build() {
    card = document.createElement('aside');
    card.id = 'tutorial-card'; card.hidden = true;
    card.setAttribute('role', 'status'); card.setAttribute('aria-live', 'polite');
    card.innerHTML = `<div class="tut-top"><span class="tut-step"></span><button type="button" class="tut-skip" data-silent>Skip tutorial</button></div>
      <h3></h3><p></p><div class="tut-actions"></div>`;
    card.querySelector('.tut-skip').onclick = () => { UI.sound('back'); finish(false); };
    document.body.append(card);
  }
  function show(id, actions = '') {
    if (!card) build();
    const c = CARDS[id];
    step = id; shownT = 0; hideT = 0;
    card.querySelector('.tut-step').textContent = c.n ? `Tutorial · ${c.n} of ${TOTAL}` : 'Tutorial';
    card.querySelector('h3').textContent = c.title;
    card.querySelector('p').innerHTML = c.body;
    card.querySelector('.tut-actions').innerHTML = actions;
    card.classList.toggle('modal', Boolean(actions));
    card.classList.toggle('urgent', Boolean(c.slow));
    card.classList.toggle('pad', UI.padMode);
    card.hidden = false;
    card.classList.remove('in'); void card.offsetWidth; card.classList.add('in');
    UI.sound('step');
    if (actions) UI.arrive(card);
  }
  function hide(next) { if (card) card.hidden = true; step = next; }

  function start(force = false) {
    if (active || (!force && (done() || returning()))) return false;
    active = true;
    if (mode !== 'arcade') chooseMode('arcade');
    if (Vehicles.current.id !== 'cart') chooseRide('cart');
    if (activeCourse.id !== 'plaza') chooseCourse('plaza');
    showLayer('title', false);
    startRun();
    return true;
  }
  function finish(completed = true) {
    active = false; scale = 1; save();
    if (completed) { show('done'); hideT = 4.5; step = 'done'; active = true; }
    else hide('');
  }
  // a restart mid-tutorial goes back to the first card of the current part
  function onStart() {
    if (!active) return;
    if (step === 'done') { hide(''); active = false; return; }
    if (isSafety()) show('aim2'); else show('charge');
  }
  function nextPart() {
    chooseMode('safety'); chooseCourse('plaza', true);
    startRun();
  }
  const steering = () => ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].some(k => G.keys[k]) || Math.abs(padSteer) > 0.3 || Math.abs(padForward) > 0.3;

  function update(dt) {
    if (!active) { scale = 1; return; }
    shownT += dt;
    let want = 1;
    switch (step) {
      case 'charge': if (G.state === 'rolling') hide('roll'); break;
      case 'roll':
        if (!G.riderAttached) hide('flipWait');
        else if (G.state === 'rolling' && canHuck(cartBody.translation())) show('bail');
        break;
      case 'bail':
        want = CARDS.bail.slow;
        if (!G.riderAttached) hide('flipWait');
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
        if (G.state === 'report' && shownT > 0.4) {
          show('crash', '<button type="button" class="btn" id="tut-next" data-pad-default>Next: Safety Trials</button><button type="button" class="quiet" id="tut-later">Finish later</button>');
          step = 'part2';
          $('tut-next').onclick = () => { hide('aim2'); nextPart(); };
          $('tut-later').onclick = () => finish(false);
        }
        break;
      case 'part2': if (G.state !== 'report') { if (isSafety()) show('aim2'); else finish(false); } break;
      case 'aim2': if (G.state === 'rolling') hide('fall'); break;
      case 'fall':
        if (isSafety() && G.state === 'ragdoll' && Aerial.airborne() && Aerial.landIn() < 0.6) show('brace');
        else if (G.state === 'settle' || G.state === 'report') finish();
        break;
      case 'brace':
        want = CARDS.brace.slow;
        if (G.wantsBrace || G.braced || (shownT > 0.25 && !Aerial.airborne())) { hide('land'); want = 1; }
        break;
      case 'land': if (G.state === 'settle' || G.state === 'report') finish(); break;
      case 'done': if ((hideT -= dt) <= 0) { hide(''); active = false; } break;
    }
    // ease into the slow-down so it reads as the clock winding down, and snap back once the player acts
    scale = want < scale ? damp(scale, want, 9, dt) : want;
  }
  return {
    start, onStart, update, finish,
    shouldStart: () => !active && !done() && !returning(),
    get active() { return active && step !== 'done'; },
    scale: () => scale,
    blocking: () => Boolean(card && !card.hidden && card.classList.contains('modal')),
  };
})();
