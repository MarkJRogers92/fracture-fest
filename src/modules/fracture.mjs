// All durations use the real playback clock. A cluster shares a single cut,
// even when Rapier delivers its contacts across several simulation steps.
// The caller applies extra immediately for each contact, before the next hit.
export function fractureShot(run, mode, injury, speed, cooldown, remaining) {
  if (mode === 'off' || injury.tier < 4) return null;
  const cinema = mode === 'cinematic';
  const previous = run.scan;
  const active = previous && remaining > 0 && cooldown > 0;
  const upgrade = cinema && injury.tier === 5 && !run.extendedBreak;
  const extreme = injury.tier === 5 && speed >= 18;
  if (active && cinema) {
    previous.count++;
    if (injury.tier === 5) previous.compounds++;
    // Extend the end of the existing shot, never restart its hit-stop or
    // accumulate time for every rib. Only one cluster gets a long take.
    if (upgrade) {
      previous.cut = true;
      run.cutV = Math.max(speed, run.cutV || 0);
    }
    const length = upgrade || previous.extended
      ? extreme || previous.compounds > 1 ? 1.5 : 1.25
      : .8;
    if (length > previous.length) {
      previous.extra = length - previous.length;
      previous.length = length;
      previous.extended = run.extendedBreak = true;
    } else previous.extra = 0;
    if (injury.tier > previous.tier) {
      previous.part = injury.part;
      previous.tier = injury.tier;
    }
    return previous;
  }
  if (cooldown > 0 && !upgrade) return null;
  const length = !cinema ? .75 : upgrade ? extreme ? 1.5 : 1.25 : .8;
  if (upgrade) run.extendedBreak = true;
  const cut = upgrade || speed > (run.cutV || 0) * 1.3;
  if (cut) run.cutV = Math.max(speed, run.cutV || 0);
  return run.scan = { part: injury.part, tier: injury.tier, length, count: 1,
    compounds: Number(injury.tier === 5), extended: upgrade, extra: 0, cut };
}

export function worstFracture(injuries, frames) {
  let index = -1;
  for (let i = 0; i < injuries.length; i++) {
    const hit = injuries[i], best = injuries[index];
    if (!hit.fracture) continue;
    if (!best || hit.tier > best.tier || (hit.tier === best.tier && hit.pts > best.pts)) index = i;
  }
  const frame = index >= 0 && frames.find(f => f.diagnoses > index);
  return frame ? { time: frame.time, injury: injuries[index] } : null;
}

// Return a small fraction of the normal speed lost against hard scenery.
// Leave the tangent and any stronger solver rebound alone. Heavy torso
// contacts return less than extremities. Never kick a body into a surface.
export function reboundSpeed(incoming, outgoing, mass, hardness) {
  if (![incoming, outgoing, mass, hardness].every(Number.isFinite)) return 0;
  if (incoming <= 8 || outgoing < 0 || hardness < .85) return 0;
  const spring = Math.min(1, (incoming - 8) / 6) * Math.min(hardness, 1.2);
  const target = Math.min(1.8, incoming * spring * (mass >= 8 ? .075 : .13));
  return Math.max(0, target - outgoing);
}
