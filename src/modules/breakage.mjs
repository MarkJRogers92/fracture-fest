// The collider breaks on one decisive blow. Smaller taps can dent the
// visible shell, but their history must never change a scored contact.
export function breakResponse(previous, impulse, threshold) {
  const old = Number.isFinite(previous) ? Math.max(0, Math.min(.94, previous)) : 0;
  if (!Number.isFinite(impulse) || !(impulse > 0) || !(threshold > 0)) return { wear: old };
  if (impulse >= threshold) return { broken: true };
  const wear = Math.min(.94, old + impulse / threshold);
  const stage = Math.floor(wear * 4);
  return stage > Math.floor(old * 4) ? { wear, stage } : { wear };
}

// Exponential drag always carries the piece forward. A tall fall must
// not reverse the horizontal path half way down.
export function driftAt(t, drag) {
  return -Math.expm1(-t * drag) / drag;
}

// Solve once on impact, then evaluate the same path on every replay seek.
// A settling rebound also slides a little. Sample the floor at its endpoint.
export function landingAt(from, vx, vy, vz, drag, offset, slide, groundAt) {
  let land = .6, floor = 0;
  for (let i = 0; i < 4; i++) {
    const distance = driftAt(land + slide, drag);
    const y = groundAt(from.x + vx * distance, from.z + vz * distance);
    floor = (Number.isFinite(y) ? y : 0) + offset;
    land = (vy + Math.sqrt(vy * vy + 19.62 * Math.max(0, from.y - floor))) / 9.81;
  }
  return { land: Math.max(.01, land), floor };
}
