// Catch the actual rising edge even if both events fall between two Rapier steps
// during hit stop. Associate the tap only with the particular live window.
const Rebound = (() => {
  const cue = $('bounce-coach'), bar = $('bounce-clock'), action = $('bounce-action');
  function press() {
    const t = RUN?.style;
    if (t && G.state === 'ragdoll' && !brakeInput() && t.window > 0 && t.window >= G.simT) t.reboundTap = t.window;
  }
  function hide() {
    if (cue.hidden) return;
    cue.hidden = true;
    $('hud').classList.remove('bounce-open');
    $('touch-brake').classList.remove('bounce-lit');
  }
  function draw() {
    const t = RUN?.style;
    if (G.state !== 'ragdoll' || !t || t.window <= 0 || t.window < G.simT) { hide(); return; }
    if (cue.hidden) {
      cue.hidden = false;
      $('hud').classList.add('bounce-open');
      $('touch-brake').classList.add('bounce-lit');
      if (AU.ctx && !t.offered) AU.tone('triangle',460,810,.09,.13);
      t.offered = true;
    }
    const key = safetyKey('Shift','LT','Bounce');
    const text = brakeInput() ? 'Release ' + key : 'Tap ' + key + ' now';
    if (text !== action.textContent) action.textContent = text;
    bar.style.transform = `scaleX(${clamp((t.window - G.simT) / t.reboundDuration,0,1)})`;
  }
  function tip() {
    const t = RUN?.style;
    return t?.offered && !t.rebounds && !StuntSchool.current ?
      (simpleArcade() ? '' : 'Release '+safetyKey('Shift','LT','Pose')+' before landing. ') +
      'Tap '+safetyKey('Shift','LT','Bounce')+' on impact to rebound.' : '';
  }
  return { press, hide, draw, tip };
})();
