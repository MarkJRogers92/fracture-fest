// ================= COURSE CHALLENGES =================
function roadScoreGoal(id) {
  const target=id==='midway' ? 11000 : id==='putt' ? 13000 : 15000;
  return {id:'combo',name:'Road trip',detail:'Score '+target.toLocaleString('en-US')+' in a single attempt.',
    test:(_,total)=>total>=target,progress:(_,total)=>fmt(Math.max(0,target-total))+' to go'};
}
const courseChallenges = {
  ...Object.fromEntries(Object.entries(Roadshow.routes).map(([id,[,title,,prop]])=>[id,[
    {id:'scatter',name:title,detail:'Move a '+(id==='superstore'?'TV box':prop.toLowerCase())+' by at least 0.9 m.',test:r=>r.trip?.seen.size>0},
    {id:'send',name:'Take flight',detail:'Perfect bail and one second of airtime.',test:r=>r.huck&&r.maxAir>=1,
      progress:r=>r.huck ? Math.min(.99,Math.floor((r.maxAir||0)*100)/100).toFixed(2)+' / 1.00 s' : 'Bail on orange'},
    Locations.goals[id] ? {
      id:'cascade',name:Locations.goals[id][0],detail:Locations.goals[id][1]+'.',
      test:r=>r.trip?.seen.size>=Locations.goals[id][2],
      progress:r=>(r.trip?.seen.size||0)+' of '+Locations.goals[id][2]
    } : roadScoreGoal(id),
  ]])),
  plaza: [
    { id: 'huck', name: 'Perfect Bail', detail: 'Bail when the lip strip turns orange.', test: run => run.huck },
    { id: 'rail', name: 'Rail Inspector', detail: 'Hit a handrail with the rider.', test: run => run.surfaces.has('Handrail') },
    { id: 'score', name: 'Trauma Ward', detail: 'Finish with 20,000 points.', test: (_run, total) => total >= 20_000, progress: (_run, total) => `${fmt(total)} of 20,000` },
  ],
  'loading-dock': [
    { id: 'boxes', name: 'Handle With Care', detail: 'Crash the rider into the cardboard boxes.', test: run => run.surfaces.has('Cardboard box') },
    { id: 'freight', name: 'Freight Damage', detail: 'Hit a cargo barrel or a pallet stack.', test: run => run.surfaces.has('Cargo barrel') || run.surfaces.has('Pallet stack') },
    { id: 'landing', name: 'Crash Landing', detail: 'Nail a perfect bail and suffer a displaced or compound fracture.', test: run => run.huck && run.injuries.some(injury => injury.tier >= 4 && injury.key !== 'concussion') },
  ],
  skatepark: [
    { id: 'side-huck', name: 'Side Exit', detail: 'Hold a direction during a perfect bail.', test: run => run.huck && run.sideBail },
    { id: 'park-rail', name: 'Rail Rattle', detail: 'Hit the skate rail with the rider.', test: run => run.surfaces.has('Grind rail') },
    { id: 'airtime', name: 'Hang Time', detail: 'Stay airborne for at least one second.', test: run => run.maxAir >= 1, progress: run => `best ${(run.maxAir ?? 0).toFixed(1)} s of 1.0 s` },
  ],
  garage: [
    { id: 'bus', name: 'Next Stop', detail: 'Fly the express lane into the shuttle bus.', test: run => run.surfaces.has('Shuttle bus') },
    { id: 'pillars', name: 'Load Bearing', detail: 'Hit concrete pillars three times.', test: run => (run.hits?.['Concrete pillar'] ?? 0) >= 3, progress: run => `${run.hits?.['Concrete pillar'] ?? 0} of 3` },
    { id: 'alarms', name: 'Neighbourhood Watch', detail: 'Set off two different car alarms.', test: run => (run.alarms?.size ?? 0) >= 2, progress: run => `${run.alarms?.size ?? 0} of 2` },
  ],
  carwash: [
    { id: 'pit', name: 'Bubble Bath', detail: 'Land in the foam pit.', test: run => run.surfaces.has('Foam pit') || run.surfaces.has('Foam cube') },
    { id: 'brushes', name: 'Full Service', detail: 'Get scrubbed by the brushes four times.', test: run => (run.hits?.['Wash brush'] ?? 0) >= 4, progress: run => `${run.hits?.['Wash brush'] ?? 0} of 4` },
    { id: 'customer', name: 'Tip Jar', detail: "Hit the customer's freshly washed car.", test: run => run.surfaces.has("Customer's car") },
  ],
  trampoline: [
    {id:'orbit',name:'Lift Off',detail:'Bounce off a trampoline bed.',test:r=>r.boosts>=1},
    {id:'slingshot',name:'Slingshot',detail:'Bank off a pink or cyan bed.',test:r=>r.banks>=1},
    {id:'transfer',name:'Planet Hopper',detail:'Jump from three different beds.',test:r=>r.bedCount>=3,progress:r=>(r.bedCount||0)+' of 3'},
  ],
  furniture: [
    {id:'books',name:'Speed Reader',detail:'Topple a bookcase.',test:r=>r.stacks>=1},
    {id:'seat',name:'Take a Seat',detail:'Tip a lounge chair.',test:r=>r.chairs>=1},
    {id:'stacks',name:'Flat Packed',detail:'Topple all four bookcases.',test:r=>r.stacks>=4,progress:r=>(r.stacks||0)+' of 4'},
  ],
  barn: [
    { id: 'cleanup', name: 'Clean Up on Aisle One', detail: 'Topple a display shelf.', test: run => run.barnShelves >= 1, progress: run => `${run.barnShelves || 0} of 3 down` },
    { id: 'wholesale', name: 'Wholesale', detail: 'Knock four boxes out of place.', test: run => run.barnGoods >= 4, progress: run => `${run.barnGoods || 0} boxes moved` },
    { id: 'twofer', name: 'Buy One Get One', detail: 'Topple two shelves in one run.', test: run => run.barnShelves >= 2, progress: run => `${run.barnShelves || 0} of 3 down` },
  ],
  bowling: [
    { id: 'frame', name: 'First Frame', detail: 'Tip at least three pins.', test: run => run.pinCount >= 3, progress: run => `${run.pinCount || 0} pins down` },
    { id: 'pocket', name: 'In the Pocket', detail: 'Tip at least seven pins.', test: run => run.pinCount >= 7, progress: run => `${run.pinCount || 0} pins down` },
    { id: 'strike', name: 'Human Bowling Ball', detail: 'Take down all ten pins in one run.', test: run => run.strike, progress: run => `${run.pinCount || 0} of 10` },
  ],
  airport: [
    { id: 'claim', name: 'Claim Ticket', detail: 'Hit a suitcase with the rider.', test: run => run.surfaces.has('Suitcase') },
    { id: 'security', name: 'Fast Track', detail: 'Hit a security gate with the rider.', test: run => run.surfaces.has('Security gate') },
    { id: 'terminal', name: 'Final Boarding', detail: 'Shatter the terminal glass.', test: run => run.glass.size > 0 },
  ],
  mall: [
    { id: 'wish', name: 'Make a Wish', detail: 'Land in the fountain.', test: run => run.surfaces.has('Fountain') },
    { id: 'window', name: 'Window Shopping', detail: 'Smash the big shop window.', test: run => [...(run.glass ?? [])].some(key => key.startsWith('window')) },
    { id: 'aisle5', name: 'Clean-up on Aisle 5', detail: 'Break three panes of glass.', test: run => (run.glass?.size ?? 0) >= 3, progress: run => `${run.glass?.size ?? 0} of 3` },
  ],
  ramp: [
    { id: 'ambulance', name: 'Call an Ambulance', detail: 'Hit the ambulance in the bay.', test: run => run.surfaces.has('Ambulance') },
    { id: 'iv', name: 'Drip Feed', detail: 'Knock over the IV pole.', test: run => run.surfaces.has('IV pole') },
    { id: 'gurney', name: 'Stretcher Case', detail: 'Crash into the gurney.', test: run => run.surfaces.has('Gurney') },
  ],
};

const courseRecordKey = 'ff-course-records-v1';
const sessionCourseRecords = {};

function readCourseStorage(key) {
  try { return localStorage.getItem(key); }
  catch { return null; }
}

function storedCourseRecords() {
  try { return JSON.parse(readCourseStorage(courseRecordKey)) || {}; }
  catch { return {}; }
}

function validBestScore(value) {
  const score = typeof value === 'string' ? Number(value) : value;
  return Number.isSafeInteger(score) && score > 0 ? score : 0;
}

// The shopping cart keeps the original record keys. Other rides keep their own best score and
// challenge clears per course, e.g. "plaza:wheelchair", so a different ride can't overwrite cart records.
const recordKey = courseId => (Vehicles.current.id === 'cart' ? courseId : `${courseId}:${Vehicles.current.id}`) + Mutators.suffix() + Dressing.suffix();

function courseRecord(courseId, records = storedCourseRecords()) {
  const key = recordKey(courseId), legacyPlaza = courseId === 'plaza' && key === courseId;
  const stored = records[key], session = sessionCourseRecords[key];
  const storedClears = Array.isArray(stored?.cleared) ? stored.cleared : [];
  const sessionClears = session?.cleared || [];
  return {
    best: Math.max(validBestScore(stored?.best), session?.best || 0, legacyPlaza ? validBestScore(readCourseStorage('ff-best-v2')) : 0),
    cleared: courseChallenges[courseId].filter(goal => storedClears.includes(goal.id) || sessionClears.includes(goal.id)).map(goal => goal.id),
  };
}

function courseProgress(courseId) {
  const { best, cleared } = courseRecord(courseId);
  return { best, cleared: cleared.length, goalCount: courseChallenges[courseId].length };
}

function challengeMarkup(title, goals) {
  return `<section class="course-challenges" aria-label="Course challenges">
    <h3>${title}</h3><ul>${goals.map(({ name, detail, status, complete, amount }) =>
      `<li><span class="goal-status${complete ? ' complete' : ''}">${status}</span><span><strong>${name}</strong><small>${detail}</small>${amount ? `<em class="goal-amount">${amount}</em>` : ''}</span></li>`
    ).join('')}</ul>
  </section>`;
}

// the report's challenges, one chip each: a tick for this run's clears, a star for an earlier clear, a cross for a miss,
// and a counted goal's progress ("4,880 / 20,000"). Each chip is a button: a tap (or keyboard focus) shows what the
// challenge asks for on the line under the chips; the status stays for screen readers
let chipDetails = 0;
function challengeChips(title, goals) {
  const id = 'chip-detail-' + (++chipDetails);
  return `<section class="course-challenges report-challenges" aria-label="Course challenges">
    <h3>${title}</h3><div class="challenge-chips">${goals.map(({ name, detail, status, complete, amount }) =>
      `<button type="button" class="chip" data-done="${complete}" data-detail="${detail}" aria-expanded="false" aria-controls="${id}">${icon(complete ? 'check' : status === 'Past clear' ? 'star' : 'cross')}<b>${name}</b>${status === 'New clear' ? '<small>New</small>' : ''}<span class="vh">: ${status}</span>${amount ? `<em class="goal-amount">${amount.replace(' of ', ' / ')}</em>` : ''}</button>`
    ).join('')}</div><p class="chip-detail" id="${id}" aria-live="polite" hidden></p>
  </section>`;
}
function showChipDetail(chip, open) {
  const box = chip.closest('.challenge-chips'), line = document.getElementById(chip.getAttribute('aria-controls'));
  for (const c of box.querySelectorAll('.chip')) c.setAttribute('aria-expanded', open && c === chip);
  if (!line) return;
  line.hidden = !open;
  line.textContent = open ? `${chip.querySelector('b').textContent}: ${chip.dataset.detail}` : '';
}
document.addEventListener('click', event => {
  const chip = event.target.closest?.('.challenge-chips .chip');
  if (chip) showChipDetail(chip, chip.getAttribute('aria-expanded') !== 'true');
});
document.addEventListener('focusin', event => {
  const chip = event.target.closest?.('.challenge-chips .chip');
  if (chip && chip.matches(':focus-visible')) showChipDetail(chip, true);
});

function courseGoalsHTML(courseId) {
  const { cleared } = courseRecord(courseId);
  const goals = courseChallenges[courseId];
  return challengeMarkup(`Challenges · ${cleared.length}/${goals.length} cleared`, goals.map(goal => {
    const complete = cleared.includes(goal.id);
    return { ...goal, complete, status: complete ? 'Cleared' : 'Open' };
  }));
}

// Rank follows the same one-star-per-challenge rule as Unlocks. A new
// vehicle or dressed set can earn a separate record, but not duplicate XP.
function firstCourseClears(courseId, earned, records, session) {
  const fresh=new Set(earned);
  for(const book of [records,session]) {
    for(const key of Object.keys(book)) {
      if(!fresh.size)return 0;
      if(key.split(/[:+]/,1)[0]!==courseId)continue;
      const ids=book[key]?.cleared;
      if(Array.isArray(ids))for(const id of ids)fresh.delete(id);
    }
  }
  return fresh.size;
}

function finishCourseRun(courseId, run, total) {
  const records = storedCourseRecords();
  const before = courseRecord(courseId, records);
  const goals = courseChallenges[courseId];
  const earned = goals.filter(goal => goal.test(run, total)).map(goal => goal.id);
  const firstClears=firstCourseClears(courseId,earned,records,sessionCourseRecords);
  const best = Math.max(total, before.best);
  const cleared = goals.filter(goal => before.cleared.includes(goal.id) || earned.includes(goal.id)).map(goal => goal.id);
  const key = recordKey(courseId);
  sessionCourseRecords[key] = { best, cleared };
  // A blocked browser store still allows records for the current session.
  try {
    localStorage.setItem(courseRecordKey, JSON.stringify({ ...records, [key]: { best, cleared } }));
    if (key === 'plaza') localStorage.setItem('ff-best-v2', String(best));
  } catch {}
  const objectivesHTML = challengeChips(`Challenges ${earned.length}/${goals.length}`, goals.map(goal => {
    const complete = earned.includes(goal.id);
    const clearedBefore = before.cleared.includes(goal.id);
    const status = complete ? (clearedBefore ? 'Cleared' : 'New clear') : (clearedBefore ? 'Past clear' : 'Missed');
    // a counted goal says how far this run got, so a miss reads as "3 of 4" rather than just "Missed"
    const amount = !complete && goal.progress ? goal.progress(run, total) : '';
    return { ...goal, complete, status, amount };
  }));
  return { best, previous: before.best, newBest: total > before.best, objectivesHTML, firstClears };
}

const courseChallengeStyle = document.createElement('style');
courseChallengeStyle.textContent = `
  .course-challenges { margin: 14px 0; text-align: left; }
  .course-challenges h3 { margin: 0 0 6px; font: 800 11px/1.2 Inter, system-ui, sans-serif; letter-spacing: .12em; text-transform: uppercase; }
  .course-challenges ul { display: grid; gap: 4px; margin: 0; padding: 0; list-style: none; }
  .course-challenges li { display: grid; grid-template-columns: 5.75em 1fr; align-items: baseline; gap: 8px; padding: 5px 7px; border-radius: 5px; background: rgba(100,115,140,.15); font-size: 12px; }
  .course-challenges small { display: inline-block; margin-left: .45em; font-size: 11px; }
  .course-challenges .goal-status { font-size: 10px; font-weight: 800; letter-spacing: .045em; text-transform: uppercase; }
  .course-challenges .goal-status.complete { color: #aef699; }
  .course-challenges .goal-amount { display: inline-block; margin-left: .45em; font: 800 11px Inter, system-ui, sans-serif; font-style: normal; color: #b0412e; white-space: nowrap; }
  .paper .course-challenges .goal-status.complete { color: #24662c; }
  @media (max-width: 500px) { .course-challenges li small, .course-challenges li .goal-amount { display: block; margin-left: 0; } }
  .challenge-chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .paper .challenge-chips .chip { cursor: pointer; gap: 5px; padding: 6px 10px; border-color: #c3ccd6; background: rgba(100,115,140,.12); color: #1d2733; font-size: 12px; }
  .paper .challenge-chips .chip .ico { width: 14px; height: 14px; color: #a23a2a; }
  .paper .challenge-chips .chip[data-done="true"] { border-color: #7fb487; background: rgba(70,160,85,.14); }
  .paper .challenge-chips .chip[data-done="true"] .ico { color: #24662c; }
  .paper .challenge-chips .chip small { margin: 0; padding: 1px 5px; border-radius: 4px; background: #24662c; color: #fff; font: 800 9px/1.3 Inter, system-ui, sans-serif; letter-spacing: .06em; text-transform: uppercase; }
  .paper .challenge-chips .goal-amount { margin-left: 2px; }
  .paper .challenge-chips .chip[aria-expanded="true"] { border-color: #1d2733; box-shadow: inset 0 0 0 1px #1d2733; }
  .paper .challenge-chips .chip:focus-visible { outline: 2px solid #a23a2a; outline-offset: 2px; }
  .paper .chip-detail { margin: 6px 2px 0; font: 600 12px/1.35 Inter, system-ui, sans-serif; color: #2c3a48; }
  .paper .chip-detail[hidden] { display: none; }
`;
document.head.append(courseChallengeStyle);
