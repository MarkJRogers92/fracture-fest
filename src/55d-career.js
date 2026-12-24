// ================= CAREER =================
// A season of 27 contracts in five chapters that strings Crash Arcade and Safety Trials together. Each contract
// fixes the course, ride, mode and sometimes a mutator, and has three goals; each goal met is a star. Stars open
// the next chapter, unlock career-only paint jobs and pay Gear Shop credits, so Arcade runs fund Safety gear.
const Career = (() => {
  const KEY = 'ff-career-v1';
  const CREDITS_PER_STAR = 8;
  const score = n => ({ label: `Score ${fmt(n)}`, test: c => !c.safety && c.total >= n, progress: c => c.safety ? '' : `${fmt(Math.round(c.total ?? 0))} of ${fmt(n)}` });
  const medal = m => ({ label: m === 'Bronze' ? 'Pass the trial' : `${m} medal`, test: c => c.safety && c.result.passed && ['Bronze', 'Silver', 'Gold'].indexOf(c.result.medal) >= ['Bronze', 'Silver', 'Gold'].indexOf(m),
    progress: c => !c.safety ? '' : c.result?.passed ? `${c.result.medal} this run` : 'not passed' });
  const medals = [medal('Bronze'), medal('Silver'), medal('Gold')];
  const air = s => ({ label: `${s.toFixed(1)} s in the air`, test: c => c.run.maxAir >= s, progress: c => `best ${(c.run.maxAir ?? 0).toFixed(2)} s` });
  const breaks = n => ({ label: `${n} fractures`, test: c => c.run.fractures >= n, progress: c => `${c.run.fractures ?? 0} of ${n}` });
  const totalTurns = run => (run.tricks || []).reduce((sum, trick) => sum + trick.turns, 0);
  const nearNote = run => run.nearMiss ? ` · best ${run.nearMiss.label.toLowerCase()}` : '';
  const turns = n => ({ label: n === 1 ? 'Land a full turn' : `Land ${n} full turns`, test: c => totalTurns(c.run) >= n, progress: c => `${totalTurns(c.run)} of ${n}${nearNote(c.run)}` });
  const mixedTrick = { label: 'Land a trick on two axes', test: c => (c.run.tricks || []).some(t => t.kinds.length >= 2), progress: () => 'hold ↑ or ↓ and ← or → together' };
  const hit = (name, label) => ({ label, test: c => c.run.surfaces.has(name) });
  const box = hit('Cardboard box', 'Hit a cardboard box');
  const gurney = hit('Gurney', 'Hit a gurney');
  const alarm = { label: 'Set off a car alarm', test: c => c.run.alarms.size > 0 };
  const sideHuck = { label: 'Perfect sideways bail', test: c => c.run.sideBail && c.run.huck };
  const brush = hit('Wash brush', 'Hit a wash brush');
  const panes = n => ({ label: n === 1 ? 'Smash a pane of glass' : `Smash ${n} panes of glass`, test: c => (c.run.glass?.size ?? 0) >= n, progress: c => `${c.run.glass?.size ?? 0} of ${n}` });
  const shopWindow = { label: 'Smash the shop window', test: c => [...(c.run.glass ?? [])].some(key => key.startsWith('window')) };
  const foam = { label: 'Reach the foam', test: c => c.run.surfaces.has('Foam pit') || c.run.surfaces.has('Foam cube') };
  const injuries = n => ({ label: `${n} diagnoses`, test: c => c.run.injuries.length >= n, progress: c => `${(c.run.injuries || []).length} of ${n}` });
  const condition = n => ({ label: `Finish at ${n}% condition`, test: c => c.safety && c.result.checkpointReached && c.condition >= n, progress: c => !c.safety ? '' : c.result?.checkpointReached ? `${c.condition ?? 0}%` : 'checkpoint missed' });
  const huck = { label: 'Perfect bail', test: c => Boolean(c.run.huck), progress: c => c.run.bailTiming ? `${c.run.bailTiming.early ? 'early' : 'late'} by ${c.run.bailTiming.s.toFixed(2)} s` : '' };
  const concussed = { label: 'Get a concussion', test: c => c.run.concussion > 0 };
  const feetFirst = { label: 'Land feet first', test: c => c.run.safe?.landing === 'foot' };
  const perfectBrace = { label: 'A perfect brace', test: c => (c.run.safe?.perfect ?? 0) > 0 };
  const spin = { label: 'Land a flat spin', test: c => (c.run.tricks || []).some(t => t.kinds.includes('spin')), progress: c => c.run.huck ? '' : 'needs a perfect bail' };
  const spinFeet = { label: 'Land a flat spin on your feet', test: c => (c.run.tricks || []).some(t => t.kinds.includes('spin') && t.landing === 'STUCK IT') };
  const thrown = m => ({ label: `Thrown ${m} m`, test: c => (c.run.throwDist ?? 0) >= m, progress: c => `${(c.run.throwDist ?? 0).toFixed(1)} m` });
  const scattered = (n, label) => ({ label, test: c => (c.run.trip?.seen?.size ?? 0) >= n, progress: c => `${c.run.trip?.seen?.size ?? 0} of ${n}` });
  const chainBest = n => ({ label: `${n}× demolition chain`, test: c => (c.run.demolition?.best ?? 0) >= n, progress: c => `best ${c.run.demolition?.best ?? 0}× of ${n}×` });
  const both = (a, b) => ({ label: `${a.label} + ${b.label.replace(/^./, ch => ch.toLowerCase())}`, test: c => a.test(c) && b.test(c),
    progress: c => [a, b].filter(g => !g.test(c) && g.progress).map(g => g.progress(c)).filter(Boolean).join(' · ') });

  const CHAPTERS = [
    { n: 1, name: 'Orientation Week', stars: 0, blurb: 'Learn the steps, the yard and the doorbusters.' },
    { n: 2, name: 'Night Shift', stars: 9, blurb: 'Skateparks, high-stakes casinos and ruined weddings.' },
    { n: 3, name: 'Road Trip', stars: 22, blurb: 'Cruise ships, ski slopes and demolition runs.' },
    { n: 4, name: 'Hall of Pain', stars: 38, blurb: 'Chain reactions and the biggest bills in town.' },
    { n: 5, name: 'Outpatients', stars: 45, blurb: 'Borrowed rides: a kids\' wagon, an office chair and a gurney. Career lends them even if they are still locked.' },
  ];
  const C = (ch, id, name, brief, mode, course, ride, goals, mutators) => ({ ch, id, name, brief, mode, course, ride, goals, mutators });
  const CONTRACTS = [
    C(1, 'first-day', 'First Day', 'Show the staff what a shopping cart can do on the Civic Center Steps.', 'arcade', 'plaza', 'cart', [score(5000), score(12000), score(25000)]),
    C(1, 'briefing', 'Splash Landing', 'Ride the Undertow Waterpark jets straight into the pool floats.', 'arcade', 'splash', 'cart', [scattered(1, 'Scatter a pool float'), score(10000), both(huck, score(18000))]),
    C(1, 'perfect-bail', 'Textbook Bail', 'Bail as the lip turns orange and huck yourself off the top step.', 'arcade', 'plaza', 'cart', [huck, both(huck, breaks(2)), both(huck, score(30000))]),
    C(1, 'freight', 'Freight Delivery', 'Aim for the cardboard freight below the loading dock.', 'arcade', 'loading-dock', 'cart', [score(6000), box, both(box, score(24000))]),
    C(1, 'handle-care', 'Doorbuster', 'Dodge the Black Friday carts and smash into the TV stacks.', 'arcade', 'superstore', 'cart', [scattered(1, 'Scatter a TV box'), scattered(3, 'Scatter 3 TV boxes'), score(22000)]),
    C(1, 'frequent-flyer', 'Frequent Flyer', 'Hang time. As much of it as you can.', 'arcade', 'plaza', 'cart', [air(1.0), air(1.6), air(2.2)]),
    C(2, 'drop-in', 'Drop In', 'The drainpipe skatepark is open late.', 'arcade', 'skatepark', 'cart', [score(8000), turns(1), both(turns(1), score(30000))]),
    C(2, 'skate-safe', 'Cash Out', 'Bump off the Lucky Break diamonds and blow up the chip stacks.', 'arcade', 'royal', 'cart', [scattered(1, 'Scatter a chip stack'), turns(1), score(25000)]),
    C(2, 'trick-ticket', 'Trick Ticket', 'Bullet Time is on. Hold Space and an arrow through the slow motion for a double flip.', 'arcade', 'skatepark', 'cart', [turns(1), turns(2), both(turns(2), mixedTrick)], ['bullet']),
    C(2, 'level-up', 'Level Up', 'Make enough noise to wake the cars below the roof deck.', 'arcade', 'garage', 'cart', [score(10000), alarm, both(alarm, score(40000))]),
    C(2, 'parking', 'Crash the Wedding', 'Send the cake tiers and champagne tower across the reception floor.', 'arcade', 'wedding', 'cart', [scattered(1, 'Knock a cake tier loose'), scattered(2, 'Knock 2 cake tiers loose'), both(huck, score(26000))]),
    C(2, 'moonlighting', 'Moonlighting', 'Low gravity, long falls. Make the most of it.', 'arcade', 'garage', 'cart', [air(1.5), air(2.5), both(air(2.5), score(30000))], ['moon']),
    C(3, 'rinse', 'Rinse Cycle', 'The car wash ski jump. Mind the brushes.', 'arcade', 'carwash', 'cart', [score(10000), score(22000), score(40000)]),
    C(3, 'suds-safety', 'All at Sea', 'Ride the rolling cruise deck straight into the buffet trolleys.', 'arcade', 'cruise', 'cart', [scattered(1, 'Scatter a buffet trolley'), scattered(2, 'Scatter 2 buffet trolleys'), score(30000)]),
    C(3, 'wheels', 'Wheels of Fortune', 'Steer as you bail at the lip to kick the chair sideways.', 'arcade', 'plaza', 'wheelchair', [score(8000), sideHuck, both(sideHuck, score(32000))]),
    C(3, 'mercy', 'Mercy Me', 'Ride the hospital ramp and aim for a gurney.', 'arcade', 'ramp', 'wheelchair', [score(8000), gurney, both(gurney, score(30000))]),
    C(3, 'accessible', 'Last Lift', 'Slip past the snowcat and launch a row of sleds down the lodge.', 'arcade', 'lodge', 'cart', [scattered(1, 'Dislodge a sled'), scattered(3, 'Dislodge 3 sleds'), score(32000)]),
    C(3, 'feet-first', 'Rubber Avalanche', 'Chain Reaction! Release the wrecking ball and bring down the tire tower.', 'arcade', 'scrapyard', 'cart', [chainBest(2), chainBest(3), score(35000)], ['chain']),
    C(4, 'head-case', 'Head Case', 'Big Head is on. Use it.', 'arcade', 'loading-dock', 'cart', [concussed, both(concussed, score(20000)), score(40000)], ['bighead']),
    C(4, 'full-house', 'Full House', 'The parking garage needs eight diagnoses, a car alarm and a full chart.', 'arcade', 'garage', 'cart', [injuries(8), both(injuries(8), alarm), injuries(18)]),
    C(4, 'glass', 'Glass Bones', 'Everything breaks. Make it count.', 'arcade', 'carwash', 'cart', [breaks(4), breaks(8), both(breaks(8), score(45000))], ['glass']),
    C(4, 'iron-lung', 'Meteor Shower', 'Chain Reaction! Trigger the museum rig and link hits before the clock resets.', 'arcade', 'museum', 'cart', [chainBest(2), chainBest(4), score(45000)], ['chain']),
    C(4, 'big-one', 'The Big One', 'Clip a brush, reach the foam and score 55,000 course points.', 'arcade', 'carwash', 'cart', [brush, both(brush, foam), both(both(brush, foam), score(55000))]),
    C(4, 'final-sale', 'Final Sale', 'Down the mall escalator and off the mezzanine. Everything must go.', 'arcade', 'mall', 'cart', [score(15000), score(35000), score(65000)]),
    C(4, 'wishing-well', 'Steel Rain', 'Chain Reaction! Break the beam at the construction site to drop the pipe rack.', 'arcade', 'site', 'cart', [chainBest(2), chainBest(3), score(50000)], ['chain']),
    C(4, 'shopfitter', 'Shopfitter', 'Glass everywhere. Leave none of it standing.', 'arcade', 'mall', 'cart', [panes(1), panes(3), both(shopWindow, panes(3))]),
    C(4, 'chief', 'Chief of Medicine', 'Back where it started. Set the record the residents talk about.', 'arcade', 'plaza', 'cart', [score(35000), score(55000), score(80000)]),
    C(5, 'joyride', 'Joyride', 'A kids\' wagon off the loading dock. Steer as you bail to kick it over sideways.', 'arcade', 'loading-dock', 'wagon', [score(8000), sideHuck, both(sideHuck, box)]),
    C(5, 'hot-desk', 'Hot Desk', 'Bail sideways from the office chair on orange and ride the flat spin all the way round.', 'arcade', 'plaza', 'chair', [huck, spin, spinFeet]),
    C(5, 'stat', 'Stat!', 'Full charge down the parkade on a gurney. Nobody stops a gurney.', 'arcade', 'garage', 'gurney', [thrown(20), thrown(25), both(thrown(25), score(30000))]),
  ];
  const byId = Object.fromEntries(CONTRACTS.map(c => [c.id, c]));

  const saved = { stars: {}, goalMasks: {}, legacyPaid: {} };
  const goalCount = mask => (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1);
  function loadProgress() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (typeof s?.pick === 'string' && Object.hasOwn(byId, s.pick)) saved.pick = s.pick;
      if (!s?.stars || typeof s.stars !== 'object' || Array.isArray(s.stars)) return;
      const validBaseline = s.legacyPaid && typeof s.legacyPaid === 'object' && !Array.isArray(s.legacyPaid);
      for (const { id } of CONTRACTS) {
        const n = s.stars[id];
        if (!Number.isInteger(n)) continue;
        const best = Math.max(0, Math.min(3, n));
        const baseline = validBaseline ? s.legacyPaid[id] : best;
        if (Number.isInteger(baseline)) saved.legacyPaid[id] = Math.max(saved.legacyPaid[id] || 0, Math.min(best, baseline));
        if (best < (saved.stars[id] || 0)) continue;
        if (best > (saved.stars[id] || 0)) delete saved.goalMasks[id];
        saved.stars[id] = best;
        const mask = s.goalMasks?.[id];
        if (Number.isInteger(mask) && mask >= 0 && mask <= 7 && goalCount(mask) === best) saved.goalMasks[id] = mask;
      }
    } catch {}
  }
  loadProgress();
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {} };
  function settleCredits() {
    const receipt = Gear.settleCareer(saved.stars, saved.legacyPaid, CREDITS_PER_STAR);
    // A wallet receipt can outlive a failed Career write. Restore the count without
    // guessing which objectives produced it.
    for (const { id } of CONTRACTS) {
      if (receipt.paid[id] > (saved.stars[id] || 0)) {
        saved.stars[id] = receipt.paid[id];
        delete saved.goalMasks[id];
      }
    }
    return receipt.earned;
  }
  settleCredits();
  const starsOf = id => saved.stars[id] | 0;
  const stars = () => CONTRACTS.reduce((sum, c) => sum + starsOf(c.id), 0);
  const chapterOpen = ch => stars() >= CHAPTERS[ch - 1].stars;
  const open = c => chapterOpen(c.ch);
  let selected = byId[saved.pick] && open(byId[saved.pick]) ? saved.pick : CONTRACTS.find(c => open(c) && starsOf(c.id) < 3)?.id ?? 'first-day';
  let viewing = false, active = null;

  // ---------- title board ----------
  const starRow = n => `<span class="cstars" aria-label="${n} of 3 stars">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}">★</i>`).join('')}</span>`;
  const modeTag = c => c.mode === 'safety' ? '<em class="ctag safety">Safety</em>' : '<em class="ctag">Arcade</em>';
  function boardHTML() {
    const total = stars(), c = byId[selected];
    const chapters = CHAPTERS.map(ch => {
      const unlocked = chapterOpen(ch.n), list = CONTRACTS.filter(x => x.ch === ch.n);
      const got = list.reduce((s, x) => s + starsOf(x.id), 0);
      return `<section class="cchapter${unlocked ? '' : ' locked'}"><h4><span>Ch. ${ch.n} · ${ch.name}</span><small>${unlocked ? `★ ${got}/${list.length * 3}` : `🔒 ★ ${ch.stars}`}</small></h4>
        <div class="clist">${list.map(x => `<button type="button" class="ccard" data-contract="${x.id}" aria-pressed="${x.id === selected}" ${unlocked ? '' : 'disabled'}>
          <b>${x.name}</b>${starRow(starsOf(x.id))}</button>`).join('')}</div></section>`;
    }).join('');
    const next = CHAPTERS.find(ch => ch.stars > total);
    const pick = CONTRACTS.find(x=>open(x) && !starsOf(x.id)) || CONTRACTS.find(x=>open(x) && starsOf(x.id)<3);
    const ride = Vehicles.list().find(ride => ride.id === c.ride).name;
    const mut = c.mutators?.length ? ` · ${c.mutators.map(id => Mutators.LIST[id].name).join(' · ')}` : '';
    return `<div class="career-head"><strong>Career · Season 1</strong><span>★ ${total} / ${CONTRACTS.length * 3}</span></div>
      ${next ? `<p class="career-next">Next chapter at ★ ${next.stars}: ${next.name}</p>` : '<p class="career-next">Every chapter open.</p>'}
      ${pick ? `<button type="button" class="next-up" data-suggest="${pick.id}"><span>Next up</span> <b>${pick.name}</b><i aria-hidden="true">›</i></button>` : ''}
      <div class="career-chapters">${chapters}</div>
      <article class="cbrief"><header><b>${c.name}</b>${modeTag(c)}</header>
        <p class="cwhere">${COURSES[c.course].name} · ${ride}${mut}</p>
        <p>${c.brief}</p>
        <p class="cwhere">Best single run · ${starsOf(c.id)}/3 stars${starsOf(c.id) && saved.goalMasks[c.id] == null ? ' · Earlier goal details unavailable' : ''}</p>
        <ol>${c.goals.map((g, i) => {
          const done = Boolean(saved.goalMasks[c.id] & (1 << i));
          return `<li class="${done ? 'done' : ''}"><i>${done ? '★' : '☆'}</i>${g.label}</li>`;
        }).join('')}</ol></article>
      ${rewardsHTML(total)}`;
  }
  function rewardsHTML(total) {
    const paints = Unlocks.PAINTS.filter(p => p.career);
    return `<p class="career-rewards">Career paint: ${paints.map(p => `<span class="${total >= p.career ? 'got' : ''}" title="${p.name}">${total >= p.career ? '' : '🔒 '}${p.name} <small>★ ${p.career}</small></span>`).join('')} · Each new star pays ${CREDITS_PER_STAR} Shop credits.</p>`;
  }
  function render(root) {
    root.innerHTML = boardHTML();
    for (const button of root.querySelectorAll('[data-contract], [data-suggest]')) button.onclick = () => {
      const suggested = button.dataset.suggest;
      select(suggested || button.dataset.contract);
      preview();
      render(root);
      const startBtn = $('startbtn');
      if (startBtn && byId[selected]) startBtn.setAttribute('aria-label', `Start contract: ${byId[selected].name}`);
      (suggested ? startBtn : root.querySelector(`[data-contract="${selected}"]`))?.focus({ preventScroll: true });
    };
  }
  // show the contract's course and ride behind the menu
  function preview() {
    const c = byId[selected];
    if (Vehicles.current.id !== c.ride) chooseRide(c.ride, false, true);
    if (activeCourse.id !== c.course) chooseCourse(c.course, true, false);
  }

  // ---------- runs ----------
  function start() {
    const c = byId[selected]; if (!c || !open(c)) return false;
    active = c;
    if (mode !== c.mode) chooseMode(c.mode, true);
    if (Vehicles.current.id !== c.ride) chooseRide(c.ride, false, true);
    chooseCourse(c.course, true, false);
    Mutators.force(c.mutators ?? []);
    return true;
  }
  function leave() { active = null; Mutators.force(null); }
  function finish(ctx) {
    const c = active; if (!c) return null;
    loadProgress();
    settleCredits();
    const before = starsOf(c.id), chapterBefore = CHAPTERS.filter(ch => stars() >= ch.stars).length, totalBefore = stars();
    const met = c.goals.map(g => Boolean(g.test(ctx)));
    const mask = met.reduce((bits, achieved, i) => bits | (Number(achieved) << i), 0);
    const thisRun = goalCount(mask), got = Math.max(before, thisRun);
    const gained = got - before;
    if (thisRun >= before) saved.goalMasks[c.id] = mask;
    saved.stars[c.id] = got;
    persist();
    const credits = settleCredits();
    if (gained) Unlocks.invalidate();
    const totalAfter = stars();
    const chapterAfter = CHAPTERS.filter(ch => totalAfter >= ch.stars).length;
    const newPaints = Unlocks.PAINTS.filter(p => p.career && p.career > totalBefore && p.career <= totalAfter).map(p => `${p.name} paint`);
    const news = [...(chapterAfter > chapterBefore ? [`Chapter ${chapterAfter}: ${CHAPTERS[chapterAfter - 1].name}`] : []), ...newPaints];
    const idx = CONTRACTS.indexOf(c), next = CONTRACTS.slice(idx + 1).find(open);
    const html = `<section class="career-result"><header><span>Career contract</span><b>${c.name}</b>${starRow(Math.max(before, got))}</header>
      <p>This run: ${thisRun}/3 · Best: ${got}/3</p>
      <ol>${c.goals.map((g, i) => `<li class="${met[i] ? 'met' : ''}" style="--d:${i * 0.055}s"><i>${met[i] ? '★' : '☆'}</i>${g.label}${!met[i] ? progressNote(g, ctx) : ''}</li>`).join('')}</ol>
      <p>${gained ? `<strong>+${gained} ★</strong> · ` : ''}${credits ? `+${credits} Shop credits · ` : ''}Career ★ ${totalAfter} / ${CONTRACTS.length * 3}${news.length ? ` · <strong>Unlocked</strong> ${news.join(' · ')}` : ''}</p>
      <div class="career-actions">${next ? `<button type="button" class="btn" id="career-next">Next: ${next.name}</button>` : ''}<button type="button" class="quiet" id="career-back">Career board</button></div></section>`;
    return { html, gained, thisRun, next, best: got, stamp: got === 3 ? 'gold' : got ? null : 'fail' };
  }
  // How close a missed goal came this run, e.g. "1 of 2 · best flip 89%".
  function progressNote(goal, ctx) {
    let text = '';
    try { text = goal.progress?.(ctx) || ''; } catch { text = ''; }
    return text ? ` <small>${text}</small>` : '';
  }
  function select(id) { loadProgress(); selected = id; saved.pick = id; persist(); }
  function goNext(next) { select(next.id); }

  return {
    CONTRACTS, CHAPTERS, stars, starsOf, render, preview, start, leave, finish, goNext,
    get viewing() { return viewing; }, set viewing(v) { viewing = v; },
    get active() { return active; },
    get selected() { return byId[selected]; },
    hudLabel: () => active ? `Career · ${active.name}` : '',
  };
})();
