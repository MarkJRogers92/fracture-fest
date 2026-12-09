// For repeatable balance comparisons, open index.html?nointro&balanceSeed=trial-1 first.
// Use the same build, engine, initial saves and input schedule for both measurements.
await new Promise(r => { const t = setInterval(() => { if (window.FF) { clearInterval(t); r(); } }, 200); });
window.runOnce = (charge, opts = {}) => {
  // opts.ride: 'cart' or 'wheelchair' (only switchable from the menu or the report)
  if (opts.ride && opts.ride !== FF.Vehicles.current.id) {
    if (FF.G.state !== 'title' && FF.G.state !== 'report') throw Error('Finish the current run before switching rides.');
    document.querySelector(`[data-ride="${opts.ride}"]`)?.click();
    if (FF.Vehicles.current.id !== opts.ride) throw Error('Unknown ride.');
  }
  if (opts.course && opts.course !== FF.course.id) {
    if (FF.G.state !== 'title' && FF.G.state !== 'report') throw Error('Finish the current run before switching courses.');
    document.getElementById('coursesbtn')?.click();
    document.querySelector(`[data-course="${opts.course}"]`)?.click();
    if (FF.course.id !== opts.course) throw Error('Unknown course.');
  }
  // opts.mutators: e.g. ['moon', 'rocket'] (Crash Arcade only); leave out to keep the menu's selection
  if (Array.isArray(opts.mutators)) { FF.Mutators.clear(); for (const id of opts.mutators) FF.Mutators.toggle(id); }
  if (FF.G.state === 'title') document.getElementById('startbtn').click();
  else FF.key('KeyR');
  FF.advance(0.3, 60, false);
  if (Number.isFinite(opts.yaw)) FF.G.aimYaw = opts.yaw;
  FF.key('Space', 'keydown'); FF.advance(0.05, 60, false); FF.G.charge = charge; FF.key('Space', 'keyup');
  let t = 0, rel = null, slow = 0, maxV = 0, xr = 0, wasX = false;
  let airStart = null, airHeld = false;
  const airKeys = [...new Set([...(opts.airKeys || []), ...(opts.flail && FF.mode === 'arcade' ? ['Space'] : [])])];
  const bailCue = document.getElementById('huckCue');
  while (t < 35 && FF.G.state !== 'report') {
    const steering = opts.steerKey && FF.G.state === 'rolling' && (opts.steerSeconds == null || t < opts.steerSeconds);
    if (steering) FF.key(opts.steerKey, 'keydown'); else if (opts.steerKey && FF.G.keys[opts.steerKey]) FF.key(opts.steerKey, 'keyup');
    if (opts.brake) FF.key('ShiftLeft', FF.G.state === 'rolling' && t >= (opts.brakeAt ?? 0) ? 'keydown' : 'keyup');
    FF.advance(1 / 60, 60, false); t += 1 / 60;
    if (FF.G.state === 'rolling' && ((opts.perfectBail && !bailCue.hidden && !bailCue.classList.contains('bail-soon')) || (opts.bailAt != null && t >= opts.bailAt))) { FF.key('Space', 'keydown'); FF.key('Space', 'keyup'); }
    if (rel == null && FF.G.state === 'ragdoll') {
      rel = t;
      if (opts.steerKey) FF.key(opts.steerKey, 'keyup');
    }
    if (airKeys.length && airStart == null && FF.G.state === 'ragdoll' && FF.Aerial.read().airborne) {
      airStart = t;
      airHeld = true;
      for (const key of airKeys) FF.key(key, 'keydown');
    }
    if (airHeld && t - airStart >= (opts.airSeconds ?? 0.65)) {
      airHeld = false;
      for (const key of airKeys) FF.key(key, 'keyup');
    }
    if (FF.G.timeScale < 0.5) slow += 1 / 60;
    const x = FF.G.xrayT > 0; if (x && !wasX) xr++; wasX = x;
    const v = FF.RB.chest.linvel(); maxV = Math.max(maxV, Math.hypot(v.x, v.y, v.z));
  }
  if (opts.steerKey) FF.key(opts.steerKey, 'keyup');
  if (opts.brake) FF.key('ShiftLeft', 'keyup');
  if (airHeld) for (const key of airKeys) FF.key(key, 'keyup');
  const R = FF.run, hist = [0, 0, 0, 0, 0, 0]; R.injuries.forEach(i => hist[i.tier]++);
  const c = FF.RB.chest.translation();
  const dbg = (R.dbg || []).slice().sort((a, b) => b - a);
  const safety = FF.mode === 'safety' ? FF.Safety.assess(FF.course.id, R, FF.G.furthestZ) : null;
  return { seed: new URLSearchParams(location.search).get('balanceSeed'), course: FF.course.name, ...(safety ? { medal: safety.medal, burden: safety.burden, reached: safety.checkpointReached } : {}), parked: !!R.parked, fullService: R.fullService ?? null, why: R.releaseCause, tricks: (R.tricks || []).map(t => t.name).join(','), mutators: FF.Mutators.suffix(), ride: FF.Vehicles.current.id, charge, finished: FF.G.state === 'report', huck: !!R.huck, airSteer: +R.airSteerSeconds.toFixed(2), airFlail: +R.airFlailSeconds.toFixed(2), surfaces: [...R.surfaces], score: R.score, n: R.injuries.length, hist: hist.slice(1).join('/'), conc: R.concussion, xrays: xr, rel: rel && +rel.toFixed(1), slow: +slow.toFixed(1), maxV: +maxV.toFixed(1), end: c.x.toFixed(1) + ',' + c.z.toFixed(1), dur: +t.toFixed(1), hits: dbg.length, top: dbg.slice(0, 8).join(' ') };
};
'ready'
