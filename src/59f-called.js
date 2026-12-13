// ================= CALLED SHOT (Crash Arcade) =================
// Each Arcade run the ER asks for one body part to land on: feet, hands, tailbone or knees. The air card
// says which part is heading for the ground, so a steer or a flip can bring the right one under you. The first
// real touchdown (after at least 0.35 s of air) is the shot: land the requested part for a flat 1,500 (with the
// crowd's hype), and everything scored in the next 0.8 s (the trick and the injuries of that impact) pays ×1.5.
// One shot per run.
// The odds differ by course. Measured in 1.43 under contact judging (the strongest supporting contact decides),
// perfect bail at 0.85 charge, ten simple strategies (nothing, one arrow, Space + arrow, Space) with the player rule
// "steer while the air card does not show the part, let go while it does". Out of ten:
//                 feet hands tailbone knees
//   plaza           9    2      1       0
//   loading-dock   10    2      1       0
//   skatepark      10    3      1       0
//   garage          4    5      0       0
//   carwash         3    3      7       0
//   ramp            6    3      3       1
//   mall (1.51)     3    5      1       1
// Rare parts were tried again with diagonals and full charge (26 more tries each): knees landed first on the
// Steps, Freight Yard, Parkade and Ramp, tailbone on every course, but knees never on the Skatepark or Car Wash.
// 2 in 10 or fewer is a LONG SHOT (×2, flat 3,000); 8 in 10 or more is a SAFE BET (×1.25, flat 750); a part that
// never came down first is not asked for on that course.
const CalledShot = (() => {
  const MULT = 1.5, WINDOW = 0.8, MIN_AIR = 0.35, FLAT = 1500;
  const TIERS = {
    long: { mult: 2, flat: 3000, tag: 'LONG SHOT' },
    even: { mult: MULT, flat: FLAT, tag: '' },
    sure: { mult: 1.25, flat: 750, tag: 'SAFE BET' },
  };
  const ODDS = {
    plaza: { feet: 'sure', hands: 'long', tailbone: 'long', knees: 'long' },
    'loading-dock': { feet: 'sure', hands: 'long', tailbone: 'long', knees: 'long' },
    skatepark: { feet: 'sure', tailbone: 'long', knees: 'never' },
    garage: { tailbone: 'long', knees: 'long' },
    carwash: { knees: 'never' },
    ramp: { knees: 'long' },
    mall: { tailbone: 'long', knees: 'long' },
  };
  const oddsFor = (course, part) => ODDS[course]?.[part] ?? 'even';
  // Head and back were left out: from a seated launch they almost never land first (1 in 60 tries of ten
  // strategies across three courses), so a request for them would be a coin with no heads.
  const TARGETS = {
    feet: { label: 'FEET', types: ['foot'] },
    hands: { label: 'HANDS', types: ['upperArm', 'forearm'] },
    tailbone: { label: 'TAILBONE', types: ['pelvis'] },
    knees: { label: 'KNEES', types: ['thigh', 'shin'] },
  };
  const LANDED = { head: 'head', back: 'back', belly: 'front', pelvis: 'tailbone', foot: 'feet', upperArm: 'hands', forearm: 'hands', thigh: 'knees', shin: 'knees' };
  const KEYS = Object.keys(TARGETS);
  const chip = $('called-chip');
  let want = null, tier = TIERS.even, state = 'off', until = -1, shown = '';

  let airTime = 0, contactPart = '', contactSurface = '', supportForce = 0;

  // rng: a seeded generator in balance runs, so the same seed asks for the same part
  function start(rng = Math.random) {
    airTime = 0; supportForce = 0; contactPart = ''; contactSurface = '';
    want = null; tier = TIERS.even; state = 'off'; until = -1;
    if (isSafety() || !RUN || Tutorial.active || (typeof Party!=='undefined'&&Party.active)||(typeof Studio!=='undefined'&&Studio.active)||Circuit.stunt || LaneParty.active) { draw(); return; }
    const course = activeCourse.id, pool = KEYS.filter(k => oddsFor(course, k) !== 'never');
    want = pool[Math.floor(rng() * pool.length) % pool.length];
    const odds = oddsFor(course, want);
    tier = TIERS[odds];
    state = 'open';
    RUN.called = { want, label: TARGETS[want].label, hit: false, landed: '', bonus: 0, odds, mult: tier.mult, flat: tier.flat };
    draw();
  }
  const matches = type => !!want && TARGETS[want].types.includes(type);

  // the live forecast for the air card: which part is heading for the ground and whether it is the one asked for
  function forecast(landIn) {
    if (state !== 'open' || !Aerial.airborne()) return null;
    const type = SafetyAir.classify(clamp(Number.isFinite(landIn) ? landIn : 0.45, 0, 0.45));
    return { label: (LANDED[type] ?? 'body'), match: matches(type) };
  }

  // A low forecast, a brush against a wall or the departing ride cannot decide the
  // shot. Of simultaneous supporting contacts, use the strongest upward force.
  function contact(part, surface, up, force) {
    if (state !== 'open' || !surface || up < 0.35) return;
    const strength = up * force;
    if (strength < supportForce || (strength === supportForce && part >= contactPart)) return;
    supportForce = strength;
    contactPart = part;
    contactSurface = surface.name;
  }

  function step(h) {
    if (state !== 'open' || G.state !== 'ragdoll') return;
    if (Aerial.airborne()) airTime += h;
    if (!supportForce) return;
    const flight = airTime;
    airTime = supportForce = 0;
    if (flight < MIN_AIR) return;
    touchdown(Tricks.landingType(contactPart), flight, contactSurface);
  }

  function touchdown(type, flight, surface = 'the course') {
    if (state !== 'open' || !(flight >= MIN_AIR) || !RUN?.called) return;
    RUN.called.landed = LANDED[type] ?? 'body';
    RUN.called.surface = surface;
    RUN.called.air = flight;
    RUN.called.at = G.simT;
    if (matches(type)) {
      state = 'hit'; until = G.simT + WINDOW; RUN.called.hit = true;
      const flat = Math.round(tier.flat * hypeMult());
      RUN.called.flatAward = flat; RUN.score += flat; RUN.called.bonus += flat;
      const c = RB.chest.translation(), long = tier === TIERS.long;
      RUN.called.long = long;
      spawnText(V3(c.x, c.y + 0.9, c.z), long ? 'LONG SHOT!' : 'CALLED IT!', `${TARGETS[want].label.toLowerCase()} first · ×${tier.mult}`, long ? '#ffd23f' : '#7dff9a', true);
      HUD.pop(`${long ? 'LONG SHOT' : 'CALLED IT'} · +${fmt(flat)}`, `${TARGETS[want].label.toLowerCase()} first · ×${tier.mult} on this impact`);
      if (AU.ctx) { AU.tone('triangle', 660, 1320, 0.1, 0.2); AU.tone('triangle', 990, 1980, 0.1, 0.22, 0.09); }
      Crowd.hype(0.12);
    } else state = 'miss';
    draw();
  }

  // the multiplier for points scored right now; the extra is tallied for the report
  function mult() { return state === 'hit' && G.simT <= until ? tier.mult : 1; }
  function credit(pts) { if (state === 'hit' && G.simT <= until && RUN?.called) RUN.called.bonus += Math.round(pts - pts / tier.mult); }

  function draw() {
    const tag = tier.tag ? ` · <em>${tier.tag}</em>` : '';
    const text = !want ? '' : state === 'open' ? `ER requests · <b>${TARGETS[want].label}</b> first · ×${tier.mult}${tag}` :
      state === 'hit' ? `Called it · <b>${TARGETS[want].label}</b> ✓` : `ER asked for ${TARGETS[want].label.toLowerCase()} · landed ${RUN?.called?.landed || 'elsewhere'}`;
    if (text === shown) return;
    shown = text;
    chip.innerHTML = text; chip.hidden = !text; chip.dataset.state = state;
    chip.dataset.odds = want ? (tier === TIERS.long ? 'long' : tier === TIERS.sure ? 'sure' : 'even') : '';
  }

  // the report row: what was asked and how it went
  function reportRow() {
    const c = RUN?.called;
    if (!c) return '';
    const odds = c.odds === 'long' ? ' (long shot)' : c.odds === 'sure' ? ' (safe bet)' : '';
    const what = c.hit ? `Called it · ${c.label.toLowerCase()} first${odds}` : `Asked for ${c.label.toLowerCase()}${odds}`;
    const evidence = c.landed ? `Landed ${c.landed} first on ${c.surface} after ${c.air.toFixed(2)} s in the air` : 'No qualifying landing after 0.35 s in the air';
    const sub = c.hit ? `${evidence} · +${fmt(c.flatAward)} and ×${c.mult} on impact` : evidence;
    return `<div class="row called${c.hit ? ' hit' : ''}"><div class="dot" style="background:${c.hit ? '#2fbf71' : '#9fb3cf'}"></div><div><span>${what}</span><small>${sub}</small></div><div class="p">+${fmt(c.bonus)}</div></div>`;
  }

  return { TARGETS: KEYS, ODDS, TIERS, oddsFor, get tier() { return tier; }, start, forecast, contact, step, touchdown, mult, credit, draw, reportRow, get want() { return want; }, get state() { return state; }, MULT };
})();
