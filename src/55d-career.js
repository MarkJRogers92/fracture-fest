// ================= CAREER =================
// A season of 24 contracts in four chapters that strings Crash Arcade and Safety Trials together. Each contract
// fixes the course, ride, mode and sometimes a mutator, and has three goals; each goal met is a star. Stars open
// the next chapter, unlock career-only paint jobs and pay Gear Shop credits, so Arcade runs fund Safety gear.
const Career = (() => {
  const KEY = 'ff-career-v1';
  const CREDITS_PER_STAR = 8;
  const score = n => ({ label: `Score ${fmt(n)}`, test: c => !c.safety && c.total >= n });
  const medal = m => ({ label: m === 'Bronze' ? 'Pass the trial' : `${m} medal`, test: c => c.safety && c.result.passed && ['Bronze', 'Silver', 'Gold'].indexOf(c.result.medal) >= ['Bronze', 'Silver', 'Gold'].indexOf(m) });
  const medals = [medal('Bronze'), medal('Silver'), medal('Gold')];
  const air = s => ({ label: `${s.toFixed(1)} s in the air`, test: c => c.run.maxAir >= s });
  const breaks = n => ({ label: `${n} fractures`, test: c => c.run.fractures >= n });
  const tricks = n => ({ label: n === 1 ? 'Land an air trick' : `${n} air tricks`, test: c => (c.run.tricks?.length ?? 0) >= n });
  const injuries = n => ({ label: `${n} diagnoses`, test: c => c.run.injuries.length >= n });
  const condition = n => ({ label: `Finish at ${n}% condition`, test: c => c.safety && c.result.checkpointReached && c.condition >= n });
  const huck = { label: 'Perfect bail', test: c => Boolean(c.run.huck) };
  const concussed = { label: 'Get a concussion', test: c => c.run.concussion > 0 };
  const feetFirst = { label: 'Land feet first', test: c => c.run.safe?.landing === 'foot' };
  const perfectBrace = { label: 'A perfect brace', test: c => (c.run.safe?.perfect ?? 0) > 0 };
  const both = (a, b) => ({ label: `${a.label} + ${b.label.replace(/^./, ch => ch.toLowerCase())}`, test: c => a.test(c) && b.test(c) });

  const CHAPTERS = [
    { n: 1, name: 'Orientation Week', stars: 0, blurb: 'Learn the steps, the yard and the paperwork.' },
    { n: 2, name: 'Night Shift', stars: 9, blurb: 'The skatepark and the parkade, after dark.' },
    { n: 3, name: 'Discharged Early', stars: 22, blurb: 'Wheelchairs, foam and the hospital ramp.' },
    { n: 4, name: 'Hall of Pain', stars: 38, blurb: 'Only the toughest patients get a plaque.' },
  ];
  const C = (ch, id, name, brief, mode, course, ride, goals, mutators) => ({ ch, id, name, brief, mode, course, ride, goals, mutators });
  const CONTRACTS = [
    C(1, 'first-day', 'First Day', 'Show the staff what a shopping cart can do on the Civic Center Steps.', 'arcade', 'plaza', 'cart', [score(5000), score(12000), score(25000)]),
    C(1, 'briefing', 'Safety Briefing', 'Same steps, opposite job: reach the landing in one piece.', 'safety', 'plaza', 'cart', medals),
    C(1, 'perfect-bail', 'Textbook Bail', 'Bail as the lip lights up and huck yourself off the top step.', 'arcade', 'plaza', 'cart', [huck, both(huck, breaks(2)), both(huck, score(30000))]),
    C(1, 'freight', 'Freight Delivery', 'The loading dock needs a demonstration of gravity.', 'arcade', 'loading-dock', 'cart', [score(6000), score(13000), score(24000)]),
    C(1, 'handle-care', 'Handle With Care', 'Get the cart off the dock and onto the landing without breaking anything.', 'safety', 'loading-dock', 'cart', medals),
    C(1, 'frequent-flyer', 'Frequent Flyer', 'Hang time. As much of it as you can.', 'arcade', 'plaza', 'cart', [air(1.0), air(1.6), air(2.2)]),
    C(2, 'drop-in', 'Drop In', 'The drainpipe skatepark is open late.', 'arcade', 'skatepark', 'cart', [score(8000), score(17000), score(30000)]),
    C(2, 'skate-safe', 'Skate Safe', 'Survive the roll-in and land the runoff.', 'safety', 'skatepark', 'cart', medals),
    C(2, 'trick-ticket', 'Trick Ticket', 'The judges want air tricks: hold Space and add an arrow after the bail.', 'arcade', 'skatepark', 'cart', [tricks(1), tricks(2), both(tricks(2), score(25000))]),
    C(2, 'level-up', 'Level Up', 'Take the parkade from the roof deck.', 'arcade', 'garage', 'cart', [score(10000), score(22000), score(40000)]),
    C(2, 'parking', 'Parking Enforcement', 'Bring it down the parkade ramps and stop at the line.', 'safety', 'garage', 'cart', medals),
    C(2, 'moonlighting', 'Moonlighting', 'Low gravity, long falls. Make the most of it.', 'arcade', 'garage', 'cart', [air(1.5), air(2.5), both(air(2.5), score(30000))], ['moon']),
    C(3, 'rinse', 'Rinse Cycle', 'The car wash ski jump. Mind the brushes.', 'arcade', 'carwash', 'cart', [score(10000), score(22000), score(40000)]),
    C(3, 'suds-safety', 'Suds Safety', 'Land in the foam, not on the concrete.', 'safety', 'carwash', 'cart', medals),
    C(3, 'wheels', 'Wheels of Fortune', 'Borrowed a wheelchair. Returning it in pieces.', 'arcade', 'plaza', 'wheelchair', [score(8000), score(18000), score(32000)]),
    C(3, 'mercy', 'Mercy Me', 'Two flights of the hospital ramp, straight to admissions.', 'arcade', 'ramp', 'wheelchair', [score(8000), score(18000), score(30000)]),
    C(3, 'accessible', 'Accessible Exit', 'Ride the ramp down without needing a second ambulance.', 'safety', 'ramp', 'wheelchair', medals),
    C(3, 'feet-first', 'Feet First', 'In Safety, hold Space plus an arrow in the air to turn your feet under you.', 'safety', 'plaza', 'cart', [feetFirst, both(feetFirst, perfectBrace), both(feetFirst, medal('Gold'))]),
    C(4, 'head-case', 'Head Case', 'Big Head is on. Use it.', 'arcade', 'loading-dock', 'cart', [concussed, both(concussed, score(20000)), score(40000)], ['bighead']),
    C(4, 'full-house', 'Full House', 'Fill the patient chart.', 'arcade', 'garage', 'cart', [injuries(8), injuries(13), injuries(18)]),
    C(4, 'glass', 'Glass Bones', 'Everything breaks. Make it count.', 'arcade', 'carwash', 'cart', [breaks(4), breaks(8), both(breaks(8), score(45000))], ['glass']),
    C(4, 'iron-lung', 'Iron Lung', 'The skatepark, and barely a scratch.', 'safety', 'skatepark', 'cart', [condition(80), condition(92), condition(100)]),
    C(4, 'big-one', 'The Big One', 'The car wash. Everything you have got.', 'arcade', 'carwash', 'cart', [score(30000), score(50000), score(75000)]),
    C(4, 'chief', 'Chief of Medicine', 'Back where it started. Set the record the residents talk about.', 'arcade', 'plaza', 'cart', [score(35000), score(55000), score(80000)]),
  ];
  const byId = Object.fromEntries(CONTRACTS.map(c => [c.id, c]));

  let saved = { stars: {} };
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s.stars === 'object') saved = { stars: s.stars, pick: s.pick }; } catch {}
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {} };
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
    const ride = c.ride === 'wheelchair' ? 'Wheelchair' : 'Shopping cart';
    const mut = c.mutators?.length ? ` · ${c.mutators.map(id => Mutators.LIST[id].name).join(' · ')}` : '';
    return `<div class="career-head"><strong>Career · Season 1</strong><span>★ ${total} / ${CONTRACTS.length * 3}</span></div>
      ${next ? `<p class="career-next">Next chapter at ★ ${next.stars}: ${next.name}</p>` : '<p class="career-next">Every chapter open.</p>'}
      <div class="career-chapters">${chapters}</div>
      <article class="cbrief"><header><b>${c.name}</b>${modeTag(c)}</header>
        <p class="cwhere">${COURSES[c.course].name} · ${ride}${mut}</p>
        <p>${c.brief}</p>
        <ol>${c.goals.map((g, i) => `<li class="${i < starsOf(c.id) ? 'done' : ''}"><i>★</i>${g.label}</li>`).join('')}</ol></article>
      ${rewardsHTML(total)}`;
  }
  function rewardsHTML(total) {
    const paints = Unlocks.PAINTS.filter(p => p.career);
    return `<p class="career-rewards">Career paint: ${paints.map(p => `<span class="${total >= p.career ? 'got' : ''}" title="${p.name}">${total >= p.career ? '' : '🔒 '}${p.name} <small>★ ${p.career}</small></span>`).join('')} · Each new star pays ${CREDITS_PER_STAR} Gear Shop credits.</p>`;
  }
  function render(root) {
    root.innerHTML = boardHTML();
    for (const button of root.querySelectorAll('[data-contract]')) button.onclick = () => {
      selected = button.dataset.contract; saved.pick = selected; persist();
      preview();
      render(root);
      root.querySelector(`[data-contract="${selected}"]`)?.focus({ preventScroll: true });
    };
  }
  // show the contract's course and ride behind the menu
  function preview() {
    const c = byId[selected];
    if (Vehicles.current.id !== c.ride) chooseRide(c.ride);
    if (activeCourse.id !== c.course) chooseCourse(c.course, true);
  }

  // ---------- runs ----------
  function start() {
    const c = byId[selected]; if (!c || !open(c)) return false;
    active = c;
    if (mode !== c.mode) chooseMode(c.mode, true);
    if (Vehicles.current.id !== c.ride) chooseRide(c.ride);
    chooseCourse(c.course, true);
    Mutators.force(c.mutators ?? []);
    return true;
  }
  function leave() { active = null; Mutators.force(null); }
  function finish(ctx) {
    const c = active; if (!c) return null;
    const before = starsOf(c.id), chapterBefore = CHAPTERS.filter(ch => stars() >= ch.stars).length, totalBefore = stars();
    const met = c.goals.map(g => { try { return Boolean(g.test(ctx)); } catch { return false; } });
    // one star per goal met; a contract keeps its best
    const got = Math.max(before, met.filter(Boolean).length);
    const gained = Math.max(0, got - before);
    if (gained) { saved.stars[c.id] = got; persist(); Gear.grant(gained * CREDITS_PER_STAR); Unlocks.invalidate(); }
    const totalAfter = stars();
    const chapterAfter = CHAPTERS.filter(ch => totalAfter >= ch.stars).length;
    const newPaints = Unlocks.PAINTS.filter(p => p.career && p.career > totalBefore && p.career <= totalAfter).map(p => `${p.name} paint`);
    const news = [...(chapterAfter > chapterBefore ? [`Chapter ${chapterAfter}: ${CHAPTERS[chapterAfter - 1].name}`] : []), ...newPaints];
    const idx = CONTRACTS.indexOf(c), next = CONTRACTS.slice(idx + 1).find(open);
    const html = `<section class="career-result"><header><span>Career contract</span><b>${c.name}</b>${starRow(Math.max(before, got))}</header>
      <ol>${c.goals.map((g, i) => `<li class="${met[i] ? 'met' : i < before ? 'old' : ''}" style="--d:${0.9 + i * 0.25}s"><i>${met[i] ? '★' : i < before ? '★' : '☆'}</i>${g.label}</li>`).join('')}</ol>
      <p>${gained ? `<strong>+${gained} ★</strong> · +${gained * CREDITS_PER_STAR} Gear credits · ` : ''}Career ★ ${totalAfter} / ${CONTRACTS.length * 3}${news.length ? ` · <strong>Unlocked</strong> ${news.join(' · ')}` : ''}</p>
      <div class="career-actions">${next ? `<button type="button" class="btn" id="career-next">Next: ${next.name}</button>` : ''}<button type="button" class="quiet" id="career-back">Career board</button></div></section>`;
    return { html, gained, next, stamp: got === 3 ? 'gold' : got ? null : 'fail' };
  }
  function goNext(next) { selected = next.id; saved.pick = selected; persist(); }

  return {
    CONTRACTS, CHAPTERS, stars, starsOf, render, preview, start, leave, finish, goNext,
    get viewing() { return viewing; }, set viewing(v) { viewing = v; },
    get active() { return active; },
    get selected() { return byId[selected]; },
    hudLabel: () => active ? `Career · ${active.name}` : '',
  };
})();
