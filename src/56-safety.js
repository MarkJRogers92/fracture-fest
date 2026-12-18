// ================= SAFETY TRIAL =================
const Safety = (() => {
  const stages = {
    airport: { tourOnly:true, clearCart:2.5, checkpoint:9.9, width:12, name:'Arrivals', label:'Baggage claim', budget:11, bonus:true, goal:'Reach the evacuation mat', seat:'Ride to the end. The belt throws you into arrivals.' },
    plaza: { checkpoint: 3, width: 6.8, name: 'Civic Steps', label: 'Lower staircase', budget: 11, number: 1, next: 'loading-dock', goal: 'Land on the crash mat', seat: 'Just ride, press nothing. The top step throws you clear.' },
    'loading-dock': { checkpoint: 3, width: 17, name: 'Freight Yard', label: 'Yard landing', budget: 11, number: 2, previous: 'plaza', next: 'skatepark', goal: 'Land on the crash mat', seat: 'Just ride, press nothing. The dock edge throws you clear.' },
    skatepark: { checkpoint: 7, width: 13, name: 'Skatepark', label: 'Bowl exit', budget: 11, number: 3, previous: 'loading-dock', next: 'garage', goal: 'Get your rider over the green line past the bowl', aim: 'Aim straight down the middle of the bowl', power: [0.68, 0.76], seat: 'Carry speed through the bowl. Leave the brake off.', cross: 'The far lip lifts you. Cross between the posts.', retry: 'Aim straight. Keep your speed up through the bowl.' },
    garage: { checkpoint: 13, x: -5.7, width: 5.2, name: 'Parkade', label: 'Exit lane', budget: 11, number: 4, previous: 'skatepark', next: 'carwash', goal: 'Cross the green line at the bottom of EXIT', aim: 'Aim all the way right into EXIT', power: [0.08, 0.3], seat: 'You stay seated. Hold the brake all the way down EXIT.', cross: 'Roll through the line before the foam wall. No stop needed.', retry: 'Aim all the way right into EXIT. Push gently, then hold the brake downhill.' },
    carwash: { checkpoint: 9.4, width: 9, name: 'Car Wash', label: 'Foam pit', budget: 11, number: 5, previous: 'garage', next: 'mall', goal: 'Land on the crash mat', seat: 'Just ride, press nothing. The kicker throws you into the pit.' },
    mall: { checkpoint: MALL_FOUNTAIN.z - MALL_FOUNTAIN.r + 0.1, width: 7, name: 'Final Sale Mall', label: 'Fountain', budget: 11, number: 6, previous: 'carwash', next: null, goal: 'Land on the crash mat in the fountain', seat: 'Just ride, press nothing. You fly out over the fountain.' },
    // bonus stage for the wheelchair only: outside the main circuit, unlocked from a Freight Yard medal
    ramp: { checkpoint: RAMP_BAY.z0, width: 5, name: 'Mercy Ramp', label: 'Drop-off bay', budget: 8, number: 'W', bonus: true, ride: 'wheelchair', previous: 'loading-dock', next: null, goal: 'Roll into the green drop-off box', aim: 'Aim straight between the rails', seat: 'You stay seated. Hold the brake down both ramps.', cross: 'Cross the front edge of the box before the ambulance.', retry: 'Aim between the rails. Hold the brake until the chair rolls into the box.' },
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

  // HUD, results and tour scoring use the same two routes to a completed target.
  function onMat(run) {
    const grade = run.safe?.target?.grade;
    return grade === 'bull' || grade === 'mat';
  }

  function reached(id, run, furthestZ) {
    return furthestZ >= stages[id].checkpoint || onMat(run);
  }

  function retry(id) {
    return stages[id].retry ?? 'Aim at the ✚. Release in the gold band, then steer your rider onto the mat.';
  }

  function steps(id) {
    return ['Start', 'Ride', SafetyMat.has(id) ? 'Land' : 'Cross'];
  }

  const severeInjury = run => run.concussion >= 2 || run.injuries.some(i => i.key !== 'concussion' && i.tier >= 4);
  function assess(id, run, furthestZ) {
    const stage = stages[id];
    const checkpointReached = reached(id, run, furthestZ);
    const damage = burden(run);
    const severe = severeInjury(run);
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
    if (!isUnlocked(id)) return `<section class="safety-trial"><h3>${stage.bonus ? 'Wheelchair stage' : `Stage ${stage.number}`} · Locked</h3><p>Earn a medal at ${COURSES[stage.previous].name} to unlock this trial.</p></section>`;
    const record = best(id);
    const target = !record ? 'First medal' : record.medal==='Bronze' ? 'Silver · ≤5 damage, no concussion' :
      record.medal==='Silver' ? 'Gold · ≤2 damage, no concussion' : 'Gold earned ✓';
    const mat = SafetyMat.has(id), judged = mat ? SafetyAir.judgesBest(id) : null;
    const labels = steps(id);
    const instructions = [
      mat ? 'Aim at ✚. Release in the gold band.' :
        id === 'garage' ? `Aim all the way right. Give the ${Vehicles.current.noun} a gentle push.` : 'Aim straight. Release in the gold band to roll.',
      stage.seat,
      mat ? 'Steer to the mat, feet down. Hold brace as the ring turns green.' : stage.cross,
    ];
    return `<section class="safety-trial"><h3>${stage.label} · ${Rescue.streak ? 'Streak ×' + Rescue.streak : 'Gold push earns a shield'}</h3>
      <p class="trial-goal"><b>Goal</b>${stage.goal}${mat ? ' with your rider' : ''}</p>
      <ol class="trial-steps">${instructions.map((text, i) => `<li><b>${labels[i]}</b><span>${text}</span></li>`).join('')}</ol>
      <ul class="trial-rules"><li class="trial-target">${record?.medal==='Gold'?target:'Next up · '+target}</li>${mat ? '<li>Mat or green line counts</li>' : ''}<li>${stage.budget} damage max</li><li>No severe injuries</li></ul>
      ${record || judged != null ? `<p class="trial-record">${record ? `Best: <b>${record.medal}</b> · ${record.burden} damage` : ''}${record && judged != null ? ' · ' : ''}${judged != null ? `Judges <b>${String(judged).replace('.0', '')}</b> / 30` : ''}</p>` : ''}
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
    const mat = onMat(run);
    const failure = !result.checkpointReached ? (SafetyMat.has(id) ? 'Missed mat and line' : id === 'garage' ? 'Missed the EXIT line' : id === 'ramp' ? 'Missed the drop-off box' : 'Missed the line') :
      result.severe ? 'Severe injury' : 'Over the damage limit';
    const bonus = TrialSkills.finish(run, result);
    const rescue = Rescue.finish(id,result);
    const advice = bonus.coach || rescue.coach || (!result.checkpointReached ? retry(id) :
      result.passed ? (result.medal === 'Gold' ? (result.burden ? 'Perfect run target · 0 damage' : 'Clean run · 0 damage') :
        result.medal === 'Silver' ? 'For Gold, finish with 2 damage or less and no concussion.' : 'For Silver, finish with 5 damage or less and no concussion.') :
      stages[id].retry ?? 'Land feet first on the mat. Hold brace when the ring turns green.');
    const objectivesHTML = `<section class="safety-trial"><h3>${result.passed ? `${result.medal} medal${newBest ? ' · Personal best' : ''}` : `No medal · ${failure}`}</h3>
      <p class="trial-coach">${advice}</p>
      ${rescue.html}${bonus.html}
      <dl><div><dt>${mat ? 'Mat' : SafetyMat.has(id) && !result.checkpointReached ? 'Mat or line' : 'Line'}</dt><dd>${mat ? 'Landed' : result.checkpointReached ? 'Crossed' : 'Missed'}</dd></div>
      <div><dt>Damage</dt><dd>${result.burden} / ${result.budget}</dd></div>
      <div><dt>Severe injury</dt><dd>${result.severe ? 'Recorded' : 'None'}</dd></div></dl>
      ${unlockedNext ? `<p class="trial-record">${COURSES[next].name} unlocked</p>` : result.passed && !next && !stages[id].bonus ? '<p class="trial-record">Every stage cleared</p>' : result.passed && stages[id].bonus ? '<p class="trial-record">Patient delivered</p>' : ''}
      <details><summary>All trial medals</summary>${medalBoard(courses)}</details>
    </section>`;
    return { ...result, newBest, newMedal, bestMedal: currentBest?.medal ?? null, bestBurden: currentBest?.burden ?? null, objectivesHTML, milestones, skillCredits: bonus.credits + rescue.credits };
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
    .safety-trial .trial-steps li { display: flex; counter-increment: step; margin: 4px 0; }
    .paper .safety-trial .trial-coach { font-weight: 700; color: #204b50; }
    .safety-trial .trial-steps b { display: inline-block; flex: 0 0 62px; padding-top: 2px; margin-right: 6px; font-size: 10px; letter-spacing: .1em; text-transform: uppercase; color: #a5f3e2; }
    .safety-trial .trial-steps b::before { content: counter(step) ' '; opacity: .7; }
    .paper .safety-trial .trial-steps b { color: #256052; }
    .paper .safety-trial .trial-record { color: #256052; }
    .safety-trial .trial-rules { display: flex; flex-wrap: wrap; gap: 4px; margin: 2px 0 6px; padding: 0; list-style: none; }
    .safety-trial .trial-rules li { padding: 2px 7px; border-radius: 999px; background: rgba(97,216,199,.18); font-size: 11px; font-weight: 700; }
    .paper .safety-trial .trial-rules li { background: rgba(37,96,82,.12); }
    .safety-trial dl { display: flex; flex-wrap: wrap; gap: 7px 16px; margin: 0; font-size: 12px; }
    .safety-trial dt { font-size: 10px; opacity: .8; }
    .safety-trial dd { margin: 2px 0 0; font-weight: 800; }
    .trial-medals { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 4px; margin: 9px 0 0; padding: 0; list-style: none; }
    .trial-medals li { padding: 5px; border: 1px solid currentColor; border-radius: 5px; color: #b2cccf; font-size: 11px; line-height: 1.25; }
    .trial-medals span, .trial-medals strong { display: block; overflow-wrap: break-word; }
    /* Six stages in two rows on narrow screens. */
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

  return { best, severeInjury, board: () => medalBoard(campaign()), stage: id => stages[id]?.tourOnly&&!Circuit.care ? null : stages[id], nextCourse: id => stages[id].next, isUnlocked, burden, assess, steps, onMat, reached, retry, previewHTML, finish };
})();
