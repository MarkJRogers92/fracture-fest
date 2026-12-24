// Unified Impact Bounce: Space (A on pad, main button on touch) triggers a
// vertical rebound plus an optional directional vault when an arrow is held.
const Rebound = (() => {
  const cue = $('bounce-coach'), bar = $('bounce-clock'), action = $('bounce-action');
  // A scenery reaction can award an early bounce while the rider is
  // still airborne. The button, target and input must agree on its owner.
  function available() {
    const t = RUN?.style;
    return G.state === 'ragdoll' && t?.window > 0 && t.window >= G.simT && !isDiving(RUN.crashdown,G.simT);
  }
  function press() {
    if (!available()) return false;
    // The direction key can be released before the next physics step.
    RUN.style.reboundTap = { window: RUN.style.window, side: steerInput(), lean: foreAftInput() };
    return true;
  }
  function hide() {
    if (cue.hidden) return;
    cue.hidden = true;
    $('hud').classList.remove('bounce-open');
    $('touch-action').classList.remove('bounce-lit');
    if (coarsePointer.matches) updateTouchControls();
  }
  function draw() {
    const t = RUN?.style;
    if (!available()) { hide(); return; }
    if (cue.hidden) {
      cue.hidden = false;
      $('hud').classList.add('bounce-open');
      $('touch-action').classList.add('bounce-lit');
      if (coarsePointer.matches) updateTouchControls();
      if (AU.ctx && !t.offered) AU.tone('triangle',460,810,.09,.13);
      t.offered = true;
    }
    const key = safetyKey('Space','A','Bounce');
    const text = 'Tap ' + key + (G.padSeen ? ' · Stick to aim' : coarsePointer.matches ? ' · Arrows aim' : ' (+ arrow to aim)');
    if (text !== action.textContent) action.textContent = text;
    bar.style.transform = `scaleX(${clamp((t.window - G.simT) / t.reboundDuration,0,1)})`;
  }
  function tip() {
    const t = RUN?.style;
    return t?.offered && !t.rebounds && !StuntSchool.current ?
      'Tap '+safetyKey('Space','A','Bounce')+' on impact to bounce (+ arrow to aim).' : '';
  }
  return { available, press, hide, draw, tip };
})();
