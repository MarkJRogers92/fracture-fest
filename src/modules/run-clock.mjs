// Score, hit stop, steering, replay samples and Rapier must share one tick.
// Keep the original 60 Hz tuning (two Rapier steps per normal tick).
export function createRunClock() {
  const tick = 1 / 60;
  let fraction = 0;
  return {
    get alpha() { return Math.max(0, fraction); },
    reset() { fraction = 0; },
    advance(dt, step, paceDisplay = false) {
      if (!Number.isFinite(dt) || dt <= 0) return 0;
      const elapsed = dt * 60;
      fraction += elapsed;
      // On a 60 Hz display a 16.6 / 16.7 ms pair can otherwise skip a
      // draw and then advance twice. Prefer the nearest whole tick, keeping
      // a small margin around half a tick so jitter cannot flip the decision.
      // Retain any lead or debt. High-refresh interpolation and manual
      // playback still consume only completed ticks.
      const nearest = Math.round(elapsed);
      const paced = paceDisplay && elapsed >= .84;
      const count = paced
        ? (Math.abs(fraction - nearest) < .625 ? nearest : Math.round(fraction))
        : Math.max(0, Math.floor(fraction + 1e-9));
      fraction -= count;
      if (Math.abs(fraction) < 1e-9) fraction = 0;
      for (let i = 0; i < count; i++) {
        if (step(tick) === false) { fraction = 0; return i + 1; }
      }
      return count;
    },
  };
}
