// Match the whole percent shown on the power meter, including both endpoints.
export function inBand(power, [low,high]) {
  const pct = Math.round(power * 100);
  return pct >= Math.round(low*100) && pct <= Math.round(high*100);
}
export function cushion(run, speed, time) {
  if (!run?.gold) return 1;
  if (run.trigger == null && speed >= 4) run.trigger = time;
  // The limbs of one rider can land several physics ticks apart.
  return run.trigger != null && time >= run.trigger && time < run.trigger + .16 ? .7 : 1;
}
export function rescueAward(gold, precise, passed, streak) {
  const next = passed ? streak+1 : 0;
  const clean = passed && gold && precise;
  return {next, clean, credits:(clean ? 5 : 0) + Math.min(10,Math.max(0,next-1)*2)};
}
export function landingPrompt({ring,braced,reserve,crossed}) {
  if (reserve <= 0 && !braced) return 'spent';
  if (braced) return ring === 'early' ? 'early' : 'hold';
  if (ring === 'now') return 'brace';
  return crossed ? 'crossed' : 'move';
}
