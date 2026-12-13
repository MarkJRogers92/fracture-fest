// ================= ARCADE STUNT CONTRACTS =================
const Contracts = (() => {
  const guide = seconds => ({
    text: `Guide the rider in the air for ${seconds.toFixed(2)} s`,
    met: run => run.airSteerSeconds >= seconds,
  });
  const flail = seconds => ({
    text: `Flail in the air for ${seconds.toFixed(2)} s`,
    met: run => run.airFlailSeconds >= seconds,
  });
  const surface = (name, text) => ({ text, met: run => run.surfaces.has(name) });
  const perfectBail = { text: 'Hit a perfect bail', met: run => run.huck };
  const trick = (kind, text) => ({ text, met: run => (run.tricks || []).some(t => !kind || t.kinds.includes(kind)) });
  // prop contracts need Set Dressing: the goal text says which prop to place (Tab while aiming)
  const prop = (text, met) => ({ text, met: run => Boolean(run.dress && met(run.dress)) });
  // ride contracts (1.38): written for one of the star-unlocked rides; picking one switches to that ride
  const rideLabel = id => Vehicles.list().find(r => r.id === id)?.label ?? id;
  const onRide = id => ({ text: `Ride the ${rideLabel(id).toLowerCase()}`, met: () => Vehicles.current.id === id });
  const spinOnFeet = { text: 'Land a flat spin on your feet', met: run => (run.tricks || []).some(t => t.kinds.includes('spin') && t.landing === 'STUCK IT') };
  const sideHuck = { text: 'Perfect sideways bail (steer as you bail)', met: run => Boolean(run.sideBail && run.huck) };
  const thrown = m => ({ text: `Get thrown ${m} m before you touch down`, met: run => (run.throwDist ?? 0) >= m });
  const rideContract = c => ({ ...c, goals: [onRide(c.ride), ...c.goals] });
  const FOOD_COURT = ['Food court table', 'Food court chair', 'Pretzel kiosk'];

  const courses = {
    ...Object.fromEntries(Object.entries(Roadshow.routes).map(([id,[,title,,prop]])=>[id,[
      {id:'road-'+id,name:title,payout:1800,goals:[perfectBail,{text:'Move at least one '+(id==='superstore'?'TV box':prop.toLowerCase()),met:r=>r.trip?.seen.size>0}]},
      {id:'road-flip-'+id,name:'Opening act',payout:2400,goals:[trick(null,'Finish an air trick'),guide(.15)]},
      Locations.goals[id] ? {
        id:'set-link-'+id,name:Locations.goals[id][0],payout:3000,
        goals:[{text:Locations.goals[id][1],met:r=>r.trip?.seen.size>=Locations.goals[id][2]},guide(.12)]
      } : {id:'road-link-'+id,name:'Traffic violation',payout:3000,goals:[{text:'Move at least two props',met:r=>r.trip?.seen.size>=2},guide(.12)]}
    ]])),
    plaza: [
      { id: 'rail-diversion', name: 'Rail Diversion', payout: 1400, goals: [
        guide(0.25), surface('Handrail', 'Hit a stair handrail'),
      ] },
      { id: 'city-liability', name: 'City Liability', payout: 1800, goals: [
        perfectBail, flail(0.30), { text: 'Score 12,000 before the contract payout', met: (_run, score) => score >= 12_000 },
      ] },
      { id: 'civic-gymnastics', name: 'Civic Gymnastics', payout: 1600, goals: [
        perfectBail, trick('flip', 'Land a front or back flip'),
      ] },
      { id: 'soft-furnishings', name: 'Soft Furnishings', payout: 1800, goals: [
        prop('Bounce off a mattress twice (place one with Tab)', d => d.bounces >= 2), flail(0.25),
      ] },
      rideContract({ id: 'swivel-shift', name: 'Swivel Shift', ride: 'chair', payout: 1800, goals: [perfectBail, spinOnFeet] }),
    ],
    'loading-dock': [
      { id: 'fragile-freight', name: 'Fragile Freight', payout: 1300, goals: [
        guide(0.25), surface('Cardboard box', 'Hit a cardboard box'),
      ] },
      { id: 'forklift-free', name: 'Forklift Free', payout: 2100, goals: [
        perfectBail, flail(0.30), { text: 'Hit a cargo barrel or pallet stack', met: run => run.surfaces.has('Cargo barrel') || run.surfaces.has('Pallet stack') },
      ] },
      { id: 'crate-roll', name: 'Crate Roll', payout: 1700, goals: [
        trick('roll', 'Land a barrel roll'), surface('Cardboard box', 'Hit a cardboard box'),
      ] },
      { id: 'stock-take', name: 'Stock Take', payout: 2000, goals: [
        prop('Scatter a cart row for RE-STOCKED (place one with Tab)', d => d.restocked > 0), surface('Cardboard box', 'Hit a cardboard box'),
      ] },
      rideContract({ id: 'recall-notice', name: 'Recall Notice', ride: 'wagon', payout: 1700, goals: [sideHuck, surface('Cardboard box', 'Hit a cardboard box')] }),
    ],
    skatepark: [
      { id: 'turf-transit', name: 'Turf Transit', payout: 1400, goals: [
        guide(0.35), surface('Green runoff', 'Hit the green runoff'),
      ] },
      { id: 'yard-sale', name: 'Yard Sale', payout: 2100, goals: [
        flail(0.35), { text: 'Hit a grind rail or loose tire', met: run => run.surfaces.has('Grind rail') || run.surfaces.has('Loose tire') },
      ] },
      { id: 'bowl-flip', name: 'Bowl Flip', payout: 1800, goals: [
        trick('', 'Land any air trick'), flail(0.25),
      ] },
    ],
    carwash: [
      { id: 'rinse-cycle', name: 'Rinse Cycle', payout: 1600, goals: [
        guide(0.30), surface('Wash brush', 'Get scrubbed by a brush'),
      ] },
      { id: 'hot-wax', name: 'Hot Wax', payout: 2400, goals: [
        perfectBail, trick('', 'Land any air trick'), surface("Customer's car", "Hit the customer's car"),
      ] },
      { id: 'soft-landing', name: 'Soft Landing', payout: 1500, goals: [
        trick('flip', 'Land a flip'), { text: 'Land it in the foam pit', met: run => (run.tricks || []).some(t => t.kinds.includes('flip')) && (run.surfaces.has('Foam pit') || run.surfaces.has('Foam cube')) },
      ] },
    ],
    trampoline: [
      {id:'moonwalk',name:'Moonwalk',payout:1500,goals:[perfectBail,{text:'Jump twice',met:r=>r.boosts>=2}]},
      {id:'bank-shot',name:'Bank Holiday',payout:2100,goals:[guide(.25),{text:'Bank off a side bed',met:r=>r.banks>=1}]},
      {id:'station',name:'Space Station',payout:2800,goals:[trick('flip','Complete a flip'),{text:'Jump from three different beds',met:r=>r.bedCount>=3}]},
    ],
    furniture: [
      {id:'club',name:'Book Club',payout:1600,goals:[perfectBail,{text:'Tip two bookcases',met:r=>r.stacks>=2}]},
      {id:'recline',name:'Fully Reclined',payout:2200,goals:[guide(.2),{text:'Topple an armchair',met:r=>r.chairs>=1}]},
      {id:'nap',name:'Sleeping on the Job',payout:2900,goals:[{text:'Bounce off a mattress at the back',met:r=>r.nap>0}]},
    ],
    barn: [
      { id: 'sample', name: 'Free Samples', payout: 1400, goals: [
        { text: 'Dislodge six boxes', met: run => run.barnGoods >= 6 },
      ] },
      { id: 'restock', name: 'Restock Required', payout: 2200, goals: [
        perfectBail, { text: 'Topple a shelf', met: run => run.barnShelves >= 1 },
      ] },
      { id: 'soda', name: 'Exact Change', payout: 3200, goals: [
        { text: 'Tip the soda machine at the back', met: run => !!run.barnVend },
      ] },
    ],
    bowling: [
      { id: 'league-night', name: 'League Night', payout: 1500, goals: [
        { text: 'Knock down five pins', met: run => run.pinCount >= 5 },
      ] },
      { id: 'split', name: 'Split Decision', payout: 2100, goals: [
        perfectBail, { text: 'Knock down three pins', met: run => run.pinCount >= 3 },
      ] },
      { id: 'the-ringer', name: 'The Ringer', payout: 3000, goals: [
        { text: 'Score a strike with all ten pins', met: run => run.strike },
      ] },
    ],
    airport: [
      { id: 'carousel', name: 'Round Trip', payout: 1800, goals: [
        guide(0.25), surface('Carousel', 'Land on the carousel'),
      ] },
      { id: 'flyby', name: 'Red Eye', payout: 2100, goals: [
        perfectBail, trick('', 'Land any air trick'),
      ] },
      { id: 'departure', name: 'Early Departure', payout: 2600, goals: [
        perfectBail, { text: 'Smash the terminal glass', met: run => run.glass.size > 0 },
      ] },
    ],
    mall: [
      { id: 'clearance-sale', name: 'Clearance Sale', payout: 1800, goals: [
        { text: 'Smash a pane of glass', met: run => (run.glass?.size ?? 0) > 0 }, trick('', 'Land any air trick'),
      ] },
      { id: 'coin-toss', name: 'Coin Toss', payout: 1600, goals: [
        trick('flip', 'Land a flip'), { text: 'Land it in the fountain', met: run => (run.tricks || []).some(t => t.kinds.includes('flip')) && run.surfaces.has('Fountain') },
      ] },
      { id: 'food-fight', name: 'Food Fight', payout: 1700, goals: [
        { text: 'Hit food court props four times', met: run => FOOD_COURT.reduce((n, name) => n + (run.hits?.[name] ?? 0), 0) >= 4 }, flail(0.25),
      ] },
    ],
    ramp: [
      { id: 'triage', name: 'Triage', payout: 1800, goals: [
        perfectBail, surface('Ambulance', 'Hit the ambulance'),
      ] },
      { id: 'discharged', name: 'Discharged', payout: 2000, goals: [
        trick('', 'Land any air trick'), surface('Gurney', 'Hit the gurney'),
      ] },
      { id: 'wet-floor', name: 'Caution: Wet Floor', payout: 1200, goals: [
        surface('Wet floor sign', 'Hit the wet floor sign'), guide(0.30),
      ] },
    ],
    garage: [
      { id: 'valet', name: 'Valet Service', payout: 1500, goals: [
        guide(0.30), { text: 'Set off a car alarm', met: run => run.alarms?.size > 0 },
      ] },
      { id: 'express-delivery', name: 'Express Delivery', payout: 2200, goals: [
        perfectBail, guide(0.40), surface('Shuttle bus', 'Hit the airport shuttle'),
      ] },
      { id: 'jaywalker', name: 'Jaywalker', payout: 2600, goals: [
        perfectBail, surface('Moving car', 'Get hit by the moving car'),
      ] },
      { id: 'stuck-it', name: 'Stick the Landing', payout: 2400, goals: [
        perfectBail, { text: 'Land an air trick on your feet', met: run => (run.tricks || []).some(t => t.landing === 'STUCK IT') },
      ] },
      { id: 'pillar-pirouette', name: 'Pillar Pirouette', payout: 2000, goals: [
        trick('', 'Land any air trick'), surface('Concrete pillar', 'Hit a concrete pillar'),
      ] },
      { id: 'slippery-customer', name: 'Slippery Customer', payout: 2200, goals: [
        prop('Slide 2 m on a wet floor (place one with Tab)', d => d.slidePts > 0 && d.slide >= 2), perfectBail,
      ] },
      rideContract({ id: 'code-blue', name: 'Code Blue', ride: 'gurney', payout: 2200, goals: [perfectBail, thrown(25)] }),
    ],
  };
  const session = new Map();
  const storageKey = courseId => `ff-arcade-contracts-v1:${courseId}`;
  const definitions = courseId => Object.hasOwn(courses, courseId) ? courses[courseId] : [];
  const find = (courseId, id) => definitions(courseId).find(contract => contract.id === id);

  function record(courseId) {
    if (session.has(courseId)) return session.get(courseId);
    let saved;
    try { saved = JSON.parse(readCourseStorage(storageKey(courseId))); } catch {}
    return {
      selected: find(courseId, saved?.selected)?.id || '',
      cleared: Array.isArray(saved?.cleared) ? definitions(courseId).filter(c => saved.cleared.includes(c.id)).map(c => c.id) : [],
    };
  }

  function save(courseId, value) {
    try {
      localStorage.setItem(storageKey(courseId), JSON.stringify(value));
      session.delete(courseId);
    }
    catch { session.set(courseId, value); }
  }

  function info(courseId, id) {
    const contract = find(courseId, id);
    if (!contract) return null;
    return { name: contract.name, detail: contract.goals.map(goal => goal.text).join(' · '), payout: contract.payout };
  }

  function previewHTML(courseId) {
    const options = definitions(courseId);
    if (!options.length) return '';
    const { selected, cleared } = record(courseId);
    const contract = info(courseId, selected);
    return `<section class="stunt-contract" aria-label="Optional stunt contracts">
      <div class="stunt-contract-controls"><label for="stunt-contract-picker">Stunt contract</label>
      <select id="stunt-contract-picker" aria-describedby="stunt-contract-brief"><option value="">No contract</option>
      ${options.map(c => `<option value="${c.id}"${selected === c.id ? ' selected' : ''}>${c.name}${c.ride ? ` · ${rideLabel(c.ride)}${rideLock(c) ? ` 🔒 ★ ${rideLock(c)}` : ''}` : ''}${cleared.includes(c.id) ? ' · Cleared' : ''}</option>`).join('')}
      </select></div>
      <p id="stunt-contract-brief" aria-live="polite">${contract ? briefText(courseId, selected) : `${cleared.length}/${options.length} cleared`}</p>
    </section>`;
  }

  // stars still needed to ride a ride contract's vehicle (0 = open)
  const rideLock = c => c.ride && Vehicles.locked(c.ride, Unlocks.stars(), false) === 'stars' ? Vehicles.list().find(r => r.id === c.ride).stars : 0;
  function briefText(courseId, id) {
    const c = find(courseId, id), contract = info(courseId, id);
    const lock = c && rideLock(c);
    return `${contract.detail} · +${fmt(contract.payout)} pts${lock ? ` · the ${rideLabel(c.ride).toLowerCase()} unlocks at ★ ${lock}` : ''}`;
  }
  function bindPreview(root, courseId) {
    const picker = root.querySelector('#stunt-contract-picker');
    if (!picker) return;
    const brief = root.querySelector('#stunt-contract-brief');
    picker.onchange = () => {
      const { cleared } = record(courseId);
      const contract = info(courseId, picker.value);
      save(courseId, { selected: contract ? picker.value : '', cleared });
      brief.textContent = contract ? briefText(courseId, picker.value) : `${cleared.length}/${definitions(courseId).length} cleared`;
      // a ride contract hops onto its ride if it is open
      const c = find(courseId, picker.value);
      if (c?.ride && !rideLock(c) && Vehicles.current.id !== c.ride && typeof chooseRide === 'function') chooseRide(c.ride);
    };
  }

  function cyclePreview(root, direction) {
    const picker = root.querySelector('#stunt-contract-picker');
    if (!picker) return;
    const count = picker.options.length;
    picker.selectedIndex = (picker.selectedIndex + direction + count) % count;
    picker.onchange?.();
  }

  function finish(courseId, run, baseTotal) {
    const contract = find(courseId, run.contractId);
    if (!contract) return { bonus: null, html: '', completed: false, newClear: false };
    const goals = contract.goals.map(goal => ({ text: goal.text, met: Boolean(goal.met(run, baseTotal)) }));
    const completed = goals.every(goal => goal.met);
    const current = record(courseId);
    const newClear = completed && !current.cleared.includes(contract.id);
    if (newClear) save(courseId, { ...current, cleared: [...current.cleared, contract.id] });
    const status = completed ? (newClear ? 'First clear' : 'Cleared') : 'Missed';
    return {
      bonus: completed ? [contract.name, 'Stunt contract payout', contract.payout] : null,
      completed,
      newClear,
      html: `<section class="stunt-contract stunt-contract-report" aria-label="Stunt contract result">
        <h3>${contract.name} <span class="${completed ? 'complete' : ''}">${status}</span></h3>
        <ul>${goals.map(goal => `<li><span class="${goal.met ? 'complete' : ''}">${goal.met ? 'Met' : 'Missed'}</span> ${goal.text}</li>`).join('')}</ul>
        ${completed ? `<p>Contract payout +${fmt(contract.payout)} pts</p>` : ''}
      </section>`,
    };
  }

  const style = document.createElement('style');
  style.textContent = `
    .stunt-contract{border-left:2px solid #e3a465;padding:6px 9px;margin:9px 0;background:rgba(100,115,140,.12);border-radius:4px}
    .stunt-contract-controls{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
    .stunt-contract label,.stunt-contract h3,.stunt-contract li span,.stunt-contract h3 span{font:800 10px/1.25 Inter,system-ui,sans-serif;letter-spacing:.07em;text-transform:uppercase}
    .stunt-contract select{min-width:120px;max-width:100%;border:1px solid #607084;background:#192535;border-radius:5px;color:#eef4f8;padding:4px 7px;font:600 12px/1.2 Inter,system-ui,sans-serif}
    #title .stunt-contract p,.stunt-contract p{margin:5px 0 0;min-height:0;color:inherit;font:600 11px/1.4 Inter,system-ui,sans-serif}
    .stunt-contract-report h3{margin:0 0 4px}.stunt-contract-report h3 span{margin-left:4px;color:#884328}
    .stunt-contract-report ul{list-style:none;padding:0;margin:0;font:600 12px/1.4 Inter,system-ui,sans-serif}
    .stunt-contract-report li span{display:inline-block;min-width:45px;color:#884328}
    .stunt-contract-report .complete{color:#24662c}
  `;
  document.head.append(style);

  return { clearedCount: () => Object.keys(courses).reduce((n, id) => n + record(id).cleared.length, 0), selected: courseId => record(courseId).selected, list: courseId => definitions(courseId), info, previewHTML, bindPreview, cyclePreview, finish };
})();
