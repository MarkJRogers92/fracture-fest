// ================= SAFETY TRIAL =================
const Safety = (() => {
  const stages = {
    airport: { tourOnly:true, clearCart:2.5, checkpoint:9.9, width:12, name:'Arrivals', label:'Baggage claim', budget:11, bonus:true, goal:'Reach the evacuation mat', seat:'Fly off the belt into arrivals.' },
    plaza: { checkpoint: 3, width: 6.8, name: 'Civic Steps', label: 'Lower staircase', budget: 11, number: 1, next: 'loading-dock', goal: 'Land on the crash mat', seat: 'Just ride, press nothing. At the top step you fly out.' },
    'loading-dock': { checkpoint: 3, width: 17, name: 'Freight Yard', label: 'Yard landing', budget: 11, number: 2, previous: 'plaza', next: 'skatepark', goal: 'Land on the crash mat', seat: 'Just ride, press nothing. At the dock edge you fly out.' },
    skatepark: { checkpoint: 7, width: 13, name: 'Skatepark', label: 'Bowl exit', budget: 11, number: 3, previous: 'loading-dock', next: 'garage', tip: 'Carry speed through the bowl. Brake only if you must.', goal: 'Get your rider over the green line past the bowl', seat: 'Ride it down. Carry speed: the far lip throws you over the line.', land: 'The far lip throws you: brace as the ring turns green' },
    garage: { checkpoint: 13, x: -5.7, width: 5.2, name: 'Parkade', label: 'Exit lane', budget: 11, number: 4, previous: 'skatepark', next: 'carwash', tip: 'Hold the brake all the way down. The foam wall at the bottom is soft.', goal: 'Ride the EXIT lane down to the green line', aim: 'Aim right until the dots run into EXIT', launch: 'Aim right into EXIT, then launch soft', power: [0.08, 0.3], seat: 'Hold the brake all the way down the EXIT lane.' },
    carwash: { checkpoint: 9.4, width: 9, name: 'Car Wash', label: 'Foam pit', budget: 11, number: 5, previous: 'garage', next: 'mall', tip: 'Charge sets how far into the pit you fly. The foam is firm today: land on the mat.', goal: 'Land on the crash mat', seat: 'Just ride, press nothing. The kicker throws you into the pit.' },
    mall: { checkpoint: MALL_FOUNTAIN.z - MALL_FOUNTAIN.r + 0.1, width: 7, name: 'Final Sale Mall', label: 'Fountain', budget: 11, number: 6, previous: 'carwash', next: null, tip: 'Launch soft: the fountain is close. Steer on the escalator to line up with the mat, left or right of the jet. The water is firm today.', goal: 'Land on the crash mat in the fountain', seat: 'Just ride, press nothing. At the mezzanine edge you fly out over the fountain.' },
    // bonus stage for the wheelchair only: outside the main circuit, unlocked from a Freight Yard medal
    ramp: { checkpoint: RAMP_BAY.z0, width: 5, name: 'Mercy Ramp', label: 'Drop-off bay', budget: 8, number: 'W', bonus: true, ride: 'wheelchair', previous: 'loading-dock', next: null, tip: 'Wheelchair only. Brake down both flights and stop in the green drop-off box.', goal: 'Stop in the green drop-off box', seat: 'Ride it down. Brake down both flights.' },
  };
  const medals = ['Bronze', 'Silver', 'Gold'];
  const recordKey = 'ff-safety-records-v1';
  const sessionRecords = {};
  const injuryCosts = [0, 1, 2, 4, 8, 12];
  const concussionCosts = [0, 4, 8, 12];

  function records() {
    try { return JSON.parse(readCourseStorage(recordKey)) || {}; }
    catch { return {}; }
  }

  function compare(first, second) {
    return medals.indexOf(first.medal) - medals.indexOf(second.medal) || second.burden - first.burden;
  }

  function best(id, saved = records()) {
    const local = sessionRecords[id];
    const entry = saved[id];
    if (!medals.includes(entry?.medal) || !Number.isInteger(entry.burden) || entry.burden < 0 || entry.burden > stages[id].budget) return local;
    return local && compare(local, entry) > 0 ? local : entry;
  }

  function isUnlocked(id) {
    const stage = stages[id];
    return Boolean(stage && !stage.tourOnly &&  (!stage.previous || best(stage.previous)));
  }

  function burden(run) {
    const parts = {};
    for (const { key, part, tier } of run.injuries) {
      if (key !== 'concussion') parts[part] = Math.max(parts[part] || 0, injuryCosts[tier] || 0);
    }
    return Object.values(parts).reduce((total, score) => total + score, concussionCosts[run.concussion] || 0);
  }

  function assess(id, run, furthestZ) {
    const stage = stages[id];
    // a landing on the crash mat counts as reaching the landing
    const checkpointReached = furthestZ >= stage.checkpoint || ['bull', 'mat'].includes(run.safe?.target?.grade);
    const damage = burden(run);
    const severe = run.concussion >= 2 || run.injuries.some(injury => injury.key !== 'concussion' && injury.tier >= 4);
    const passed = checkpointReached && damage <= stage.budget && !severe;
    let medal = null;
    if (passed) medal = !run.concussion && damage <= 2 ? 'Gold' : !run.concussion && damage <= 5 ? 'Silver' : 'Bronze';
    return { checkpointReached, burden: damage, budget: stage.budget, severe, passed, medal };
  }

  function campaign(saved = records()) {
    return Object.entries(stages).filter(([, stage]) => !stage.bonus).map(([id, stage]) => ({ name: stage.name, medal: best(id, saved)?.medal }));
  }

  function medalBoard(courses) {
    return `<ul class="trial-medals" aria-label="Safety circuit medals">${courses.map(({ name, medal }) =>
      `<li data-medal="${medal ?? ''}"><span>${name}</span><strong>${medal ?? 'No medal'}</strong></li>`).join('')}</ul>`;
  }

  function previewHTML(id) {
    if(stages[id]?.tourOnly||Circuit.care)return '';
    const stage = stages[id];
    const title = stage.bonus ? 'Wheelchair stage' : `Stage ${stage.number} of ${Object.values(stages).filter(s => !s.bonus).length}`;
    if (!isUnlocked(id)) return `<section class="safety-trial"><h3>${stage.bonus ? 'Wheelchair stage' : `Stage ${stage.number}`} · Locked</h3><p>Earn a medal at ${COURSES[stage.previous].name} to unlock this trial.</p></section>`;
    const record = best(id);
    const mat = SafetyMat.has(id), judged = mat ? SafetyAir.judgesBest(id) : null;
    return `<section class="safety-trial"><h3>${title} · ${stage.label}</h3>
      <ul class="trial-rules"><li>${mat ? 'Reach the mat or the line' : 'Cross the green line'}</li><li>${stage.budget} damage max</li><li>No bad breaks</li></ul>
      <p class="trial-goal"><b>Goal</b>${stage.goal}${mat ? ': your rider, not the cart' : ''}</p>
      <ol class="trial-steps"><li><b>Launch</b>${mat ? 'Aim at the ✚ beacon over the mat' : stage.launch ?? 'Aim down the run'}</li>
        <li><b>Ride</b>${mat ? 'Just ride, press nothing: you fly out at the edge' : stage.tip}</li>
        <li><b>Land</b>${mat ? '← → over the mat, ↑ ↓ feet down, then hold brace as the ring turns green' : stage.land ?? 'If you are thrown, brace as the ring turns green'}</li></ol>
      ${record || judged != null ? `<p class="trial-record">${record ? `Best: <b>${record.medal}</b> · ${record.burden} damage` : ''}${record && judged != null ? ' · ' : ''}${judged != null ? `Judges <b>${String(judged).replace('.0', '')}</b> / 30` : ''}</p>` : ''}
      ${medalBoard(campaign())}
    </section>`;
  }

  function finish(id, run, furthestZ) {
    const result = assess(id, run, furthestZ);
    const saved = records();
    const previous = best(id, saved);
    const entry = { medal: result.medal, burden: result.burden };
    const newBest = result.passed && isUnlocked(id) && (!previous || compare(entry, previous) > 0);
    const newMedal = newBest && result.medal !== previous?.medal;
    const next = stages[id].next;
    const unlockedNext = newBest && next && !isUnlocked(next);
    if (newBest) {
      sessionRecords[id] = entry;
      try { localStorage.setItem(recordKey, JSON.stringify({ ...saved, [id]: entry })); }
      catch { /* Keep the record for this session when storage is blocked. */ }
    }
    const currentBest = newBest ? entry : previous;
    const courses = campaign(saved);
    const milestones = [];
    if (result.passed && courses.every(course => course.medal)) {
      milestones.push('circuit');
      if (courses.every(course => course.medal === 'Gold')) milestones.push('gold');
    }
    const objectivesHTML = `<section class="safety-trial"><h3>${result.passed ? `${result.medal} medal${newBest ? ' · Personal best' : ''}` : 'Safety trial missed'}</h3>
      <dl><div><dt>Line</dt><dd>${result.checkpointReached ? 'Crossed' : 'Missed'}</dd></div>
      <div><dt>Damage</dt><dd>${result.burden} / ${result.budget}</dd></div>
      <div><dt>Severe injury</dt><dd>${result.severe ? 'Recorded' : 'None'}</dd></div></dl>
      ${unlockedNext ? `<p class="trial-record">${COURSES[next].name} unlocked</p>` : result.passed && !next && !stages[id].bonus ? '<p class="trial-record">Every stage cleared</p>' : result.passed && stages[id].bonus ? '<p class="trial-record">Patient delivered</p>' : ''}
      ${medalBoard(courses)}
    </section>`;
    return { ...result, newBest, newMedal, bestMedal: currentBest?.medal ?? null, bestBurden: currentBest?.burden ?? null, objectivesHTML, milestones };
  }

  const style = document.createElement('style');
  style.textContent = `
    .safety-trial { margin: 14px 0; padding: 9px 12px; border-left: 3px solid #61d8c7; border-radius: 4px; background: rgba(57,160,153,.12); text-align: left; }
    .safety-trial h3 { margin: 0 0 6px; font: 800 11px/1.2 Inter, system-ui, sans-serif; letter-spacing: .12em; text-transform: uppercase; }
    #title .safety-trial p,.safety-trial p { margin: 3px 0; font-size: 12px; line-height: 1.35; }
    .safety-trial .trial-record { color: #a5f3e2; font-weight: 800; }
    .safety-trial .trial-goal { margin: 2px 0 4px !important; font-weight: 700; }
    .safety-trial .trial-goal b { display: inline-block; margin-right: 6px; padding: 1px 6px; border-radius: 4px; background: #61d8c7; color: #0b2427; font-size: 10px; letter-spacing: .1em; text-transform: uppercase; }
    .safety-trial .trial-steps { margin: 4px 0 2px; padding: 0; list-style: none; counter-reset: step; font-size: 12px; line-height: 1.35; }
    .safety-trial .trial-steps li { counter-increment: step; margin: 3px 0; }
    .safety-trial .trial-steps b { display: inline-block; min-width: 62px; margin-right: 6px; font-size: 10px; letter-spacing: .1em; text-transform: uppercase; color: #a5f3e2; }
    .safety-trial .trial-steps b::before { content: counter(step) ' '; opacity: .7; }
    .paper .safety-trial .trial-steps b { color: #256052; }
    .paper .safety-trial .trial-record { color: #256052; }
    .safety-trial .trial-rules { display: flex; flex-wrap: wrap; gap: 4px; margin: 2px 0 6px; padding: 0; list-style: none; }
    .safety-trial .trial-rules li { padding: 2px 7px; border-radius: 999px; background: rgba(97,216,199,.18); font-size: 11px; font-weight: 700; }
    .paper .safety-trial .trial-rules li { background: rgba(37,96,82,.12); }
    .safety-trial dl { display: flex; flex-wrap: wrap; gap: 7px 16px; margin: 0; font-size: 12px; }
    .safety-trial dt { font-size: 10px; opacity: .8; }
    .safety-trial dd { margin: 2px 0 0; font-weight: 800; }
    .trial-medals { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 4px; margin: 9px 0 0; padding: 0; list-style: none; }
    .trial-medals li { padding: 5px; border: 1px solid currentColor; border-radius: 5px; color: #b2cccf; font-size: 11px; line-height: 1.25; }
    .trial-medals span, .trial-medals strong { display: block; overflow-wrap: break-word; }
    /* five columns are too narrow for a stage name on a phone: three and two, without splitting words */
    @media (max-width: 520px) { .trial-medals { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
    .trial-medals [data-medal="Bronze"] { color: #ffd3a9; }
    .trial-medals [data-medal="Silver"] { color: #e2f1ff; }
    .trial-medals [data-medal="Gold"] { color: #ffdf80; }
    .paper .trial-medals li { color: #3d626c; }
    .paper .trial-medals [data-medal="Bronze"] { color: #855027; }
    .paper .trial-medals [data-medal="Silver"] { color: #466683; }
    .paper .trial-medals [data-medal="Gold"] { color: #785400; }
  `;
  document.head.append(style);

  return { stage: id => stages[id]?.tourOnly&&!Circuit.care ? null : stages[id], nextCourse: id => stages[id].next, isUnlocked, burden, assess, previewHTML, finish };
})();
