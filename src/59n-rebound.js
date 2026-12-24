// Unified Impact Bounce: Space (A on pad, main button on touch) triggers a
// vertical rebound plus an optional directional vault when an arrow is held.
const Rebound = (() => {
  const cue = $('bounce-coach'), bar = $('bounce-clock'), action = $('bounce-action');
  function press() {
    const t = RUN?.style;
    if (t && G.state === 'ragdoll' && t.window > 0 && t.window >= G.simT) t.reboundTap = t.window;
  }
  function hide() {
    if (cue.hidden) return;
    cue.hidden = true;
    $('hud').classList.remove('bounce-open');
    $('touch-action').classList.remove('bounce-lit');
    $('touch-brake').classList.remove('bounce-lit');
  }
  function draw() {
    const t = RUN?.style;
    if (G.state !== 'ragdoll' || !t || t.window <= 0 || t.window < G.simT) { hide(); return; }
    if (cue.hidden) {
      cue.hidden = false;
      $('hud').classList.add('bounce-open');
      $('touch-action').classList.add('bounce-lit');
      if (AU.ctx && !t.offered) AU.tone('triangle',460,810,.09,.13);
      t.offered = true;
    }
    const key = safetyKey('Space','A','Bounce');
    const text = 'Tap ' + key + ' (+ arrow to aim)';
    if (text !== action.textContent) action.textContent = text;
    bar.style.transform = `scaleX(${clamp((t.window - G.simT) / t.reboundDuration,0,1)})`;
  }
  function tip() {
    const t = RUN?.style;
    return t?.offered && !t.rebounds && !StuntSchool.current ?
      'Tap '+safetyKey('Space','A','Bounce')+' on impact to bounce (+ arrow to aim).' : '';
  }
  return { press, hide, draw, tip };
})();
