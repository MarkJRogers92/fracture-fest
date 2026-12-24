// Unified charge rate: snappy enough to feel responsive, steady enough to dial power %.
export const chargeRate = simple => simple ? 0.65 : 1.0;

export function directionPose(side, lean) {
  return Math.abs(side) > .3 ? 'kick' : lean > .3 ? 'reach' : lean < -.3 ? 'tuck' : 'star';
}

// Keep the player's last direction through a neutral frame. The same press can
// begin on the cart, end before the lip, then take effect on the first air step.
export function makeFlightInput() {
  let held = false, last = 'star', pose = null;
  function remember(side, lean) {
    if (!held) return;
    const next = directionPose(side, lean);
    if (next !== 'star') last = next;
  }
  function reset() { held = false; last = 'star'; pose = null; }
  return {
    reset, remember,
    press(side, lean) {
      reset();
      held = true;
      remember(side, lean);
    },
    release(side, lean) {
      if (!held) return;
      remember(side, lean);
      held = false;
      pose = last;
    },
    get held() { return held; },
    get next() { return last; },
    get pose() { return pose; }
  };
}

// Count real playing time, not the slowed simulation clock. A stronger
// mutator still wins, and the existing landing ease remains in charge.
export function firstFlightScale(simple, elapsed, scale) {
  if (!simple || elapsed >= 1) return scale;
  return Math.min(scale ?? 1, .34);
}
