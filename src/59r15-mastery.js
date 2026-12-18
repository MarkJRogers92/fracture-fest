// Rider goals reward different play styles without changing a ride's handling.
// Store one bit per goal so a completed run can earn more than one stamp.
const RiderGoals = (() => {
  const key = 'ff-rider-goals-v1';
  const pose = id => r => r.style?.seen.has(id);
  const bail = ['Bail on orange', r => r.huck];
  const air = ['Stay airborne for one second', r => r.maxAir >= 1];
  const trick = ['Land an air trick', r => r.tricks.length];
  const bank = ['Roll into a different surface', r => r.aftertouch?.banks];
  const goals = {
    classic: [bail, ['Score 10,000 points', (r,n)=>n>=10000], ['Flip after a perfect bail', r=>r.huck && r.tricks.some(t=>t.kinds.includes('flip'))]],
    meshy: [air, ['Strike a Starfish pose',pose('star')], ['Hit a handrail at Civic Center Steps',r=>activeCourse.id==='plaza' && r.surfaces.has('Handrail')]],
    patient: [['Bail from the wheelchair',r=>Vehicles.current.id==='wheelchair' && r.releaseCause==='bail'], ['Hold a Tuck pose',pose('tuck')], bank],
    zero: [bail, ['Use a ride’s signature move',r=>r.rideMove], ['Ring a bell at Tilt County Fair',r=>activeCourse.id==='midway' && r.trip?.bells]],
    punk: [trick, ['Strike a Flying Kick pose',pose('kick')], ['Link three different Style moves',r=>r.style?.seen.size>=3]],
    crew: [['Bail below 60% power',r=>r.releaseCause==='bail' && G.charge<.6], air, ['Land a timed rebound',r=>r.style?.rebounds]],
    gram: [['Boost the mobility scooter',r=>Vehicles.current.id==='scooter' && r.rideMove], ['Damage three fixtures in one run',r=>r.property?.hits>=3], ['Scatter three shuffle pucks',r=>activeCourse.id==='village' && r.trip?.seen.size>=3]],
    pops: [['Bail sideways',r=>r.sideBail], ['Pop a wheelie',r=>r.freestyle?.moves.includes('wheelie')], ['Score 15,000 in the wagon',(r,n)=>Vehicles.current.id==='wagon' && n>=15000]],
    disco: [['Hold any pose',r=>r.style?.poses], bank, ['Perform a signature combo',r=>r.style?.signature]],
  };
  const ranks = ['Rookie','Regular','Headliner','Legend'];
  const count = mask => (mask&1)+((mask>>1)&1)+((mask>>2)&1);
  const book = {};
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    for (const id of Object.keys(goals)) if (Number.isInteger(saved?.[id]) && saved[id]>=0 && saved[id]<=7) book[id]=saved[id];
  } catch {}
  function finish(id,score) {
    if (!Object.hasOwn(goals,id) || book[id]===7) return '';
    const earned = [];
    let mask = book[id] || 0;
    goals[id].forEach(([label,test],i)=>{
      if (!(mask & (1<<i)) && test(RUN,score)) { earned.push(label); mask |= 1<<i; }
    });
    if (!earned.length) return '';
    book[id]=mask;
    let temporary=false;
    try { localStorage.setItem(key,JSON.stringify(book)); } catch { temporary=true; }
    const n=count(mask);
    return '<div class="rider-promotion"><b>'+ranks[n]+' · '+n+'/3</b><span>'+earned.join(' · ')+(temporary?' · Session only':'')+'</span></div>';
  }
  const toggle=$('cast-goals'), list=$('cast-tasks');
  function show(id,open) {
    const mask=book[id]||0, n=count(mask);
    toggle.setAttribute('aria-expanded',String(open));
    toggle.textContent=open?'Profile':'Goals '+n+'/3';
    $('cast-stars').hidden=$('cast-bio').hidden=open;
    list.hidden=!open;
    list.innerHTML='<strong>Crash Arcade · '+ranks[n]+' · '+n+'/3</strong>'+goals[id].map(([label],i)=>
      '<div'+((mask & (1<<i))?' class="earned">✓ ':'>○ ')+label+'</div>').join('');
  }
  return {finish, show, rank:id=>count(book[id]||0)};
})();
