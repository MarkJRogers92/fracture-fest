// ================= COACH: ONE PROMPT AT A TIME =================
// For a player's first few finished runs, a run shows only the basics: charge, bail on
// orange and steer the landing. After that it adds the trick prompts (Load and the ride
// trick, flips, poses, rebounds), and each one retires once the move reaches Silver in
// the Stunt Book. Stunt School always teaches every prompt. Tours skip the first-run wait
// because the player chose them for the tricks. Coach only reads saves (the Medical File
// and the Stunt Book), so it needs no key of its own.
const Coach = (() => {
  const FIRST_RUNS = 3, SILVER = 3;
  const MOVES = {
    load: ['eject', 'dive', 'cannon', 'side'],
    flip: ['front', 'back', 'roll'],
    pose: ['star', 'tuck', 'reach', 'kick'],
    rebound: ['rebound'],
  };
  function plan() {
    if (StuntSchool.current) return { load: true, flip: true, pose: true, rebound: true };
    const ranks = Style.progress();
    const learned = ids => Math.max(...ids.map(id => ranks[id] || 0)) >= SILVER;
    const newcomer = !Circuit.active && Stats.runs() < FIRST_RUNS;
    return Object.fromEntries(Object.entries(MOVES).map(([what, ids]) => [what, !newcomer && !learned(ids)]));
  }
  // Fixed for the whole run, so a prompt never disappears while the player reads it.
  const show = what => (RUN.hints ??= plan())[what];
  return { show, plan, FIRST_RUNS, SILVER };
})();
