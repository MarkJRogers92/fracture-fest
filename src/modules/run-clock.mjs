// Score, hit stop, steering, replay samples and Rapier must share one tick.
// Keep the original 60 Hz tuning (two Rapier steps per normal tick).
export function createRunClock() {
  const tick = 1 / 60;
  let fraction = 0;
  return {
    get alpha() { return fraction; },
    reset() { fraction = 0; },
    advance(dt, step) {
      if (!Number.isFinite(dt) || dt <= 0) return 0;
      fraction += dt * 60;
      const count = Math.floor(fraction + 1e-9);
      fraction = Math.max(0, fraction - count);
      for (let i = 0; i < count; i++) {
        if (step(tick) === false) { fraction = 0; return i + 1; }
      }
      return count;
    },
  };
}
