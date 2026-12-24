// The clock here is real playing time, so slow motion doesn't turn holds into taps.
export function makeDropTap() {
  let down = null;
  const short = time => down !== null && time >= down && time - down <= .21;
  return {
    short,
    press(time, ready) { down = ready ? time : null; },
    cancel() { down = null; },
    release(time, ready) {
      const tap = ready && short(time);
      down = null;
      return tap;
    },
    get pending() { return down !== null; }
  };
}

const DROP_SPEED = 16;
export const DROP_RANGE = 32;
export function isDiving(drop, time) {
  return !!drop && time >= drop.start && time - drop.start < DROP_RANGE / DROP_SPEED &&
    (drop.hit == null || time < drop.hit);
}

// Target velocity for the centre of mass. Preserve spin and a little forward travel.
export function dropVelocity(v) {
  return { x: v.x * .12, y: Math.min(-DROP_SPEED, v.y), z: v.z * .12 };
}

export const WAVE_RADIUS = 3.4;
export function waveSpeed(mass, distance) {
  if (!(mass > 0 && Number.isFinite(mass)) || !(distance >= 0 && distance < WAVE_RADIUS)) return 0;
  const reach = 1 - distance / WAVE_RADIUS;
  return 8.5 * reach * Math.min(1, Math.sqrt(5 / mass));
}
