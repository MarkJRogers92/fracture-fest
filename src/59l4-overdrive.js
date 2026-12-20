// Overdrive owns its route, inventory and wallet. No course, campaign or gear
// save is used. Draws are independent of frame rate, physics and menu visits.
const Overdrive=(()=>{
  const KEY='ff-overdrive-v1', SAVE='ff-overdrive-stop-v1';
  const venues=['plaza','loading-dock','skatepark','garage','carwash','mall','airport','bowling','barn'];
  const tiers=['Common','Rare','Legendary','Cursed'];
  const {house,cover,...base}=Championship.perks;
  const perks={
    ...base,
    cartage:['Abandoned Cart','After bail, each hard cart hit pays 1,500. Up to 4 hits.',1,'M3 6h11l3 8h36l-7 22H16L10 12H3ZM19 41a5 5 0 1 0 .1 0M41 41a5 5 0 1 0 .1 0'],
    chiro:['Questionable Chiropractor','30% more lift on rebounds. Earn 2,000 for each.',1,Risk.icons.plus],
    receipt:['Keep the Receipt','Get $1 back on every goal you clear.',0,Terminal.perks.fraud[3]],
    overtime:['Overtime','Each different Style move pays 1,000 at a boss.',1,Risk.icons.star],
    hazard:['Hazard Pay','Double the goal points with one life left.',2,Risk.icons.pulse],
    lastCall:['Last Call','Earn 5,000 for a perfect bail and rebound.',1,Risk.icons.bolt],
    debt:['Bad Debt','Double B route goal points. Halve A route goal points. Bosses unchanged.',3,Championship.perks.house[3]],
    coupon:['Double Coupon','Double the next stage’s goal points, including boss rematches.',1,Risk.icons.bolt],
    life:['Spare Life','Get one life back. Maximum 3.',1,Risk.icons.pulse],
  };

  // The original draw pool and original pair order are part of a saved
  // 1.81 trip's rules. A new run always uses the expanded workshop.
  const classic=Object.keys(perks);
  const I=Risk.icons;
  const additions={
    pre:['Pre-Existing Condition','Triple the first fracture payout.',1,I.plus,'First fracture pays 4×.'],
    miles:['Frequent Flyer Miles','Next launch gains 5% speed per full second aloft. Max 3 s.',0,I.wing,'8% per second.'],
    change:['Loose Change','On a clear, get $1 per prop broken. Max $3.',0,perks.receipt[3],'Up to $5 from props.'],
    brittle:['Brittle Economics','On a clear, get $1 per fracture up to $5. New shops cost $2 more per item.',3,perks.fraud[3]],
    wind:['Second Wind','Each full rotation restores 0.35 s of control.',1,I.pulse,'Restore 0.6 s instead.'],
    crooked:['Questionable Physics','Three rebounds. The third briefly reverses gravity.',2,I.bolt],
    bogo:['Buy One, Get One','A perfect bail launches a second empty cart.',2,perks.cartage[3]],
    baggage:['Emotional Baggage','Suitcases and boxes get an extra kick on impact.',0,perks.butterfingers[3],'Double the kick.'],
    launchpad:['Launch Pad','Perfect bails gain 1.2 m/s of lift.',0,I.wing,'Gain 2 m/s instead.'],
    slowhand:['Grace Period','Gain 0.2 s to tap Rebound.',0,I.pulse,'Gain 0.35 s instead.'],
    model:['Runway Model','Poses use half the energy.',0,perks.photo[3],'Poses need no energy.'],
    roller:['Power Roll','Aftertouch rolls push 30% harder.',0,perks.pinball[3],'Push 50% harder.'],
    slingshot:['Slingshot','Side bails kick you 40% farther sideways.',0,I.wing,'70% stronger kick.'],
    dizzy:['Vertigo','Spin 40% faster on tricks. Lose 30% air steering.',3,perks.gymnast[3]],
    vector:['Air Traffic Control','20% stronger air steering.',0,I.wing,'Steering gains 35% instead.'],
    jackpot:['Autograph','Earn 5,000 for a signature move.',1,I.star,'Signatures pay 8,000.'],
    hustle:['Side Hustle','Every 2nd B clear pays another $4.',1,perks.receipt[3],'Even B clears pay $6 extra.'],
    payroll:['Payroll','Earn 750 points per $1 in hand at launch, up to $12.',1,perks.fraud[3]],
    crashloan:['Payday Loan','Get $3 more per clear. Lose half of non-boss goal points.',3,perks.debt[3]],
    turbo:['Runaway Cart','On a bail the empty cart shoots forward 30% faster.',1,perks.cartage[3],'Cart gains 50% instead.'],
    split:['Split Decision','Each different surface hit pays 650. Max 8.',0,perks.variety[3]],
    jet:['Air Superiority','While flipping, keep full steering and spend 25% less energy.',2,I.bolt],
    rails:['Third Rail','Get 2,500 per successful Aftertouch follow-up. Double for bank shots.',1,perks.pinball[3]],
    rush:['Sugar Rush','Start at 2× Style. Spend 30% more energy on steering and flails.',3,I.bolt],
    marquee:['Marquee','Reach 3× Style for 2,000 per distinct move, up to four.',2,I.star],
  };
  Object.assign(perks,additions);
  const legendary=[
    ['wind','pinball','Free play','Each rebound refills the air meter'],
    ['change','scrap','Coin cascade','Domino links pay up to $6 on a clear'],
    ['flyer','crooked','Holding pattern','Briefly hover at the peak of your first jump'],
    ['bogo','butterfingers','Wholesale','Both carts get an extra burst on perfect bails'],
    ['baggage','turbo','Priority freight','Launch nearby loose props as the cart passes'],
    ['pre','fraud','Double billing','Extra 1,000 per fracture, up to six'],
    ['miles','launchpad','Air miles','Previous airtime also adds lift to every bail'],
    ['slowhand','spring','Extended warranty','Unlock a third rebound'],
    ['model','photo','Contact sheet','Each new pose refills 0.4 s of control'],
    ['roller','rails','Cross town','Aftertouch rolls get a higher hop'],
    ['slingshot','vector','Hard turn','Side bails start a 0.6 s steering surge'],
    ['dizzy','gymnast','Steady cam','Cancel the steering penalty'],
    ['jackpot','showtime','Standing ovation','A signature adds another 1× Style'],
    ['hustle','receipt','Expense account','Get $2 extra per B clear'],
    ['payroll','brittle','Shell company','Cancel the shop surcharge'],
    ['crashloan','debt','Consolidation','On B routes, cancel Payday Loan’s penalty'],
    ['jet','battery','Cruise control','Spend half as much steering energy without flailing'],
    ['rush','marquee','Top billing','Lift the Style cap to 8×'],
  ];
  // A route carries a rules number so expansions never reshuffle a checkpoint.
  const previous=Object.keys(perks);
  const workshop={
    magnet:['Human Magnet','Pull nearby loose props toward you after bail.',1,I.plus],
    frequent:['Frequent Faller','Each rebound adds more lift than the last.',1,I.wing],
    support:['Emotional Support Cart','Your empty cart tries to follow you for 2 s.',1,perks.cartage[3]],
    volatile:['Unstable Merchandise','Your first 3 breaks scatter nearby loose objects.',1,I.bolt],
    timeshare:['Timeshare','Bail with two stunt doubles who plow through props.',2,I.star],
    butter:['Buttered Floors','Your rider slides on contact. Rolls push 25% harder.',0,I.wing],
    violation:['Workplace Violation','Three breakaway warning signs. Each adds 1× Style.',0,I.shield],
    rewind:['Second Opinion','Your next missed stage rewinds once for free.',2,I.pulse],
    cushion:['Air Cushion','Slow your first descent for half a second.',0,I.wing],
    thrust:['Rear Engine','Every bail kicks you another 2 m/s forward.',0,I.bolt],
    booster:['Popcorn Ceiling','First airborne pose gives a quick lift.',0,I.star],
    pogo:['Pogo Shoes','Bouncier limbs on every impact.',0,perks.pinball[3]],
    swivel:['Swivel Seat','Steer 60% harder during the first half second of flight.',0,I.wing],
    recharge:['Solar Powered','Recover a little energy while falling without Flail.',0,I.plus],
    snap:['Snapback','Full control refill after each rebound.',0,I.bolt],
    skid:['Power Steering','Turn 50% harder on the approach.',0,I.wing],
    timer:['Time Extension','Get 0.15 s more to tap Rebound.',0,I.plus],
    piston:['Hydraulics','Airborne rolls and flips cost 35% less.',0,I.bolt],
    clutch:['Clutch Pedal','At one life, launch 12% faster and steer 30% harder.',1,I.pulse],
    pacer:['Cruise Mode','Steer at half energy cost when not flailing.',0,I.plus],
    home:['Home Advantage','Get $2 extra on standard route clears.',0,perks.receipt[3]],
    overtimePay:['Sunday Rates','Boss clears pay an extra $6.',0,I.star],
    reserve:['Rainy Day Fund','Earn $3 on clearance with one life left.',1,I.pulse],
    union:['Union Card','A clear after a miss earns $4 extra.',0,I.shield],
    markup:['Inflation','Future shops cost $1 more. +4,000 per stage.',3,perks.debt[3]],
    wholesale:['Bulk Discount','Common perks cost $1 less in future shops.',1,I.plus],
    dividend:['Compound Interest','Earn $1 per $5 saved on a clear, up to $4.',1,perks.receipt[3]],
    bailout:['Bailout','Get $1 on a non-boss miss that costs a life.',0,I.shield],
    photoFinish:['Front Page','Perfect bail with a pose earns 3,000.',0,perks.photo[3]],
    flightPlan:['Flight Plan','Earn 800 for every full 5 m thrown. Max 4,800.',0,I.wing],
    training:['Training Wheels','An unassisted bail without Load pays 1,600.',0,perks.cartage[3]],
    witness:['Witness Protection','An early bail with a fracture earns 3,000.',0,I.shield],
    midnight:['Last Minute','Bail late for 2,500.',0,I.bolt],
    slowBurn:['Slow Burn','Earn 1,500 per full second in the air. Max 6,000.',1,I.wing],
    returning:['Return Policy','Reunite with the cart after bailing for 6,500.',1,perks.cartage[3]],
    damage:['Damage Deposit','Earn 400 per diagnosis up to 10.',0,I.plus],
    dancer:['Two Left Feet','A barrel roll earns 3,500.',0,I.star],
    solo:['Solo Act','Earn 4,000 with exactly one distinct Style move.',1,I.star],
    lucky:['Lucky Seven','Hit a 7× combo to bank 7,777.',1,I.bolt],
    extra:['Extra Credit','Any move repeated in a run earns 2,000 once.',0,I.plus],
    specialist:['Pose Coach','Earn 2,500 per distinct pose.',1,perks.photo[3]],
    scrapheap:['Scrapyard','Break two props in quick succession for 4,000.',0,perks.scrap[3]],
    blackout:['Blackout','A concussion pays 3,200.',0,I.pulse],
    tumble:['Tumble Dryer','Earn 1,500 per full trick rotation. Max 6 turns.',1,I.wing],
    front:['Front Runner','A frontflip and perfect bail earn 4,500.',1,I.bolt],
    reverse:['Backup Plan','A backflip with a rebound earns 5,500.',1,I.star],
    send:['Special Delivery','Travel 12 m in a Superman bail for 4,000.',0,I.wing],
    clean:['Clean Getaway','No fractures and a completed trick pay 8,000.',1,I.shield],
    auction:['Auction House','Cash out at 10% of the medical bill. Cap 9,000.',2,perks.receipt[3]],
    bumper:['Fender Bender','Bank 2,000 per successful roll after a rebound.',0,I.bolt],
    precision:['Laser Focus','A perfect bail with no side kick pays 2,000.',0,I.star],
    rocket:['Fire Escape','Start a stage with no cash to earn 5,000.',0,I.plus],
    freight:['Clearance Rack','Earn 500 per broken prop, knocked pin or spilled item. Cap 10.',1,perks.scrap[3]],
    redline:['Redline','Stack a 3× combo and 3× Style to earn 7,000.',2,I.pulse],
  };
  Object.assign(perks,workshop);
  // Keep the exact rules-3 order and card text for old checkpoints and links.
  const original=Object.keys(perks);
  const featured={
    frequent:['Frequent Faller','Two rebounds. Each launches higher.',1,I.wing,'Three rebounds with stronger lift.'],
    support:['Emotional Support Cart','After bail, the empty cart chases you for 2 s.',1,perks.cartage[3],'Cart leads your turns and follows 1 s longer.'],
    magnet:['Human Magnet','Pull loose goods within 5 m toward you for 3 s.',1,I.plus,'Stronger pull for 5 s with 7 m reach.'],
    kickstart:['Third Gear','Link 3 different Style moves for a midair launch.',1,I.bolt,'Launch again at 5 different moves.'],
    jackpad:['OSHA Violation','Break signs or props to leave bounce pads for 2 s.',1,perks.pinball[3],'Bigger pads last 4 s.'],
    claims:['Questionable Insurance','Double the first injury on each body part. Repeats pay zero.',3,I.shield,'Triple each first injury.'],
  };
  const presets={BOUNCE:'frequent',FETCH:'support',MAGNET:'magnet',LIFTOFF:'kickstart',OSHA:'jackpad',CLAIMS:'claims'};
  const rushHour=['Rush Hour','Earn $3 more per clear. Rebound timing is 40% tighter.',3,I.pulse,'Earn $5 more per clear.'];
  for(const [id,card] of Object.entries(featured))perks[id]??=card;
  perks.deadline=rushHour;
  const cardFor=(t,id)=>t.rules>=4&&featured[id]||perks[id];
  const evolution=(t,id)=>cardFor(t,id)?.[4];
  // Free, mutually exclusive. Offered after the third successful objective.
  const ultimates={
    zeroG:['Zero G','Glide at half gravity for the first two seconds after bail.',I.wing],
    rescue:['Nine Lives','Each boss clear restores one life, up to three.',I.pulse],
    unlimited:['Infinite Battery','Never spend air control energy on steering, tricks or poses.',I.bolt],
    windfall:['Golden Ticket','Double all cash earned on clears, including loot.',perks.receipt[3]],
    superstar:['Superstar','Every distinct move adds 1.5× Style. Lift its cap to 10×.',I.star],
    orbit:['Gravity Well','Draw loose props in, then fling them away on touchdown.',I.plus],
    springboard:['Spring Loaded','Four rebound chances. Each launches you forward too.',I.wing],
    wild:['Wild Card','A perfect bail and a signature can replace any non-boss goal.',I.shield],
    scoreRush:['Grand Slam','Triple bonus points on every boss clear.',I.star],
    reset:['Time Machine','One free rewind per five-stage sector after a miss.',I.pulse],
  };
  function ultimateDraft(t){
    if(t.rules<3||t.stars<3||t.ultimate)return [];
    const ids=Object.keys(ultimates),rnd=seededRandom(t.key+':ultimate');
    return [0,1,2].map(()=>ids.splice(Math.floor(rnd()*ids.length),1)[0]);
  }
  const wheelhouse=[
    ['magnet','volatile','Slingshot sale','Extend both prop effects to 8 m'],
    ['support','returning','Separation anxiety','Pull the cart closer for another second'],
    ['frequent','pogo','Jack in the box','Gain a minimum of three rebounds'],
    ['thrust','flightPlan','Red eye','Triple the forward kick'],
    ['butter','roller','Skating rink','Push rolls twice as hard as normal'],
    ['timeshare','skid','Wide load','Doubles fan out twice as far'],
    ['timer','snap','Overtime period','Keep the rebound cue open for at least 1 s'],
    ['swivel','pacer','Air traffic','Steering boost lasts the full flight'],
    ['booster','cushion','Thermal lift','Every distinct pose earns a lift'],
    ['clutch','reserve','Last stand','Double the extra one-life payout'],
    ['home','union','Office hours','Another $2 per standard clear'],
    ['wholesale','markup','Price match','Cancel Inflation’s shop surcharge'],
    ['rewind','bailout','Do over','Get two free rewinds this run instead of one'],
    ['dividend','overtimePay','Profit sharing','Gain interest on every $3 saved'],
    ['photoFinish','specialist','Magazine cover','Earn 5,000 more for two poses',r=>r.style.poses>=2,5000],
    ['violation','scrapheap','Red tape','Earn 4,000 more for hitting a warning sign',r=>r.odKit?.signCount,4000],
    ['recharge','slowBurn','Long haul','Earn 5,000 more after 1.5 s aloft',r=>r.maxAir>=1.5,5000],
    ['reverse','front','Reversal','Earn 8,000 more for both flips',r=>r.style.seen.has('front')&&r.style.seen.has('back'),8000],
    ['lucky','redline','Jackpot','Earn 9,000 more at 4× combo and Style',r=>r.peakCombo>=4&&r.style.mult>=4,9000],
    ['auction','damage','Class action','Earn 6,000 more on six diagnoses',r=>r.injuries?.length>=6,6000],
    ['send','precision','Airmail express','Earn 5,000 more for a 12 m perfect bail',r=>r.huck&&r.throwDist>=12,5000],
    ['piston','tumble','Wind tunnel','Earn 7,000 more for two trick turns',r=>turns(r)>=2,7000],
  ];
  const turns=r=>(r.tricks||[]).reduce((s,k)=>s+(k.turns||1),0);
  const newPairs=[...legendary,...wheelhouse];
  const headliners=[
    ['frequent','deadline','Punch clock','Four rebound attempts every stage'],
    ['support','magnet','Shopping spree','Your cart pulls in its own cloud of merchandise'],
    ['claims','damage','Double coverage','Cover the first two injuries on each part'],
    ['kickstart','wind','Jet lag','Each Third Gear launch refills the air meter'],
    ['jackpad','support','Parking violation','The empty cart can launch from pads too'],
    ['jackpad','violation','Safety inspector','Each pad launch awards 2,000 points'],
    ['deadline','timer','Clock out','Cancel the Rush Hour timing penalty'],
    ['kickstart','frequent','Connecting flight','Each Third Gear launch adds one rebound, up to four'],
  ];
  const expandedPairs=[...newPairs,...headliners];
  const specialsFor=t=>t?.rules===2?legendary:t?.rules===3?newPairs:expandedPairs;
  const pairsFor=t=>t.rules===1?links:[...specialsFor(t),...links];
  const linked=(t,id)=>pairsFor(t).filter(([a,b])=>(id===a&&t.perks.includes(b))||(id===b&&t.perks.includes(a)));
  const level=(t,k)=>!t.perks.includes(k)?0:t.stars-(t.boughtAt?.[k]??t.stars)>=2&&evolution(t,k)?2:1;
  function stats(t){
    const levels=Object.fromEntries(t.perks.map(id=>[id,level(t,id)]));
    if(t.ultimate)levels[t.ultimate]=1;
    if(t.ultimate==='unlimited')levels.model=2;
    return {...levels,rules:t.rules,airSeconds:t.airSeconds||0,finalLife:t.lives===1};
  }
  function loadout(t){
    const ids=inventory(t);
    const active=pairsFor(t).filter(([a,b])=>ids.includes(a)&&ids.includes(b));
    return {active,items:ids.map(id=>{
      const [name,desc,tier,,next]=cardFor(t,id), rank=level(t,id);
      const remaining=next?Math.max(0,2-(t.stars-t.boughtAt[id])):0;
      return {name,desc,tier,next,rank,remaining};
    })};
  }
  function acquire(t,id){
    t.perks.push(id);
    t.boughtAt[id]=t.stars;
  }

  const pairs=[
    ['cartage','scrap','Hit and run','+4,000 for a solo cart hit and a broken prop',r=>r.cartHits>0&&r.wrecks>0,4000],
    ['chiro','spring','Repeat customer','+7,000 for two rebounds',r=>r.style.rebounds>=2,7000],
    ['chiro','lastCall','On the house','+4,000 for a pose and rebound',r=>r.style.poses>0&&r.style.rebounds>0,4000],
    ['overtime','hazard','Night shift','+7,500 for a trick at a boss',(r,t)=>r.tricks.length>0&&t.stops.length%5===0,7500],
  ];
  const links=[...Championship.pairs,...pairs];
  const link=(t,id)=>linked(t,id)[0];
  const unlocks={lastCall:'Clear 2 B routes in one run',chiro:'Beat the stage 5 boss',overtime:'Beat the stage 10 boss',hazard:'Beat the stage 15 boss'};
  function bonuses(t,r){
    const rows=Championship.bonuses(t,r);
    const has=id=>t.perks.includes(id);
    if(has('cartage')&&r.cartHits)rows.push([perks.cartage[0],'Solo cart hits',1500*Math.min(r.cartHits,4)]);
    if(has('chiro')&&r.style.rebounds)rows.push([perks.chiro[0],'Rebounds',2000*r.style.rebounds]);
    if(has('lastCall')&&r.huck&&r.style.rebounds)rows.push([perks.lastCall[0],'Perfect bail + rebound',5000]);
    if(has('overtime')&&!(t.stops.length%5)&&r.style.seen.size)rows.push([perks.overtime[0],'Different moves',1000*r.style.seen.size]);
    for(const [a,b,name,,test,pts] of pairs)if(has(a)&&has(b)&&test(r,t))rows.push([name,perks[a][0]+' + '+perks[b][0],pts]);
    const add=(id,detail,pts)=>{if(has(id)&&pts>0)rows.push([perks[id][0],detail,pts])};
    add('payroll','Cash on hand',750*Math.min(12,t.cash));
    add('jackpot','Signature',r.style.signature?(level(t,'jackpot')===2?8000:5000):0);
    add('split','Different surfaces',650*Math.min(8,r.surfaces?.size||0));
    add('rails','Aftertouch hits and banks',2500*((r.aftertouch?.hits||0)+(r.aftertouch?.banks||0)));
    add('marquee','3× Style or better',r.style.mult>=3?2000*Math.min(4,r.style.seen.size):0);
    if(has('pre')&&has('fraud')&&r.fractures)rows.push(['Double billing','Up to six fractures',1000*Math.min(6,r.fractures)]);
    if(t.rules>=3){
      const s=r.style,seen=id=>s.seen.has(id);
      const poseKinds=['kick','reach','tuck','star'].filter(seen).length;
      const award=(id,hit,pts)=>{if(hit)add(id,perks[id][1],pts)};
      award('markup',true,4000);
      award('photoFinish',r.huck&&s.poses,3000);
      award('flightPlan',r.throwDist,800*Math.min(6,Math.floor(r.throwDist/5)));
      award('training',r.releaseCause==='bail'&&!s.launch,1600);
      award('witness',r.bailTiming?.early&&r.fractures,3000);
      award('midnight',r.bailTiming&&!r.bailTiming.early,2500);
      award('slowBurn',r.maxAir,1500*Math.min(4,Math.floor(r.maxAir)));
      award('returning',r.cartContact,6500);
      award('damage',r.injuries?.length,400*Math.min(10,r.injuries?.length||0));
      award('dancer',seen('roll'),3500);
      award('solo',s.seen.size===1,4000);
      award('lucky',r.peakCombo>=7,7777);
      award('extra',s.moves?.length>s.seen.size,2000);
      award('specialist',poseKinds,2500*poseKinds);
      award('scrapheap',r.smashChain?.best>=2,4000);
      award('blackout',r.concussion,3200);
      award('tumble',true,1500*Math.min(6,turns(r)));
      award('front',seen('front')&&r.huck,4500);
      award('reverse',seen('back')&&s.rebounds,5500);
      award('send',seen('dive')&&r.throwDist>=12,4000);
      award('clean',!r.fractures&&r.tricks.length,8000);
      award('auction',r.bill,Math.min(9000,Math.floor(r.bill/10)));
      award('bumper',s.rebounds,2000*(r.aftertouch?.hits||0));
      award('precision',r.huck&&!r.sideBail,2000);
      award('rocket',!t.cash,5000);
      award('freight',true,500*Math.min(10,(r.wrecks||0)+(r.pinCount||0)+(r.barnGoods||0)));
      award('redline',r.peakCombo>=3&&s.mult>=3,7000);
      if(has('jackpad')&&has('violation')&&r.odKit?.bounced)
        rows.push(['Safety inspector',r.odKit.bounced+' pad launches',r.odKit.bounced*2000]);
      for(const [a,b,name,,test,points] of wheelhouse){
        if(test&&has(a)&&has(b)&&test(r))rows.push([name,perks[a][0]+' + '+perks[b][0],points]);
      }
    }
    return rows;
  }

  // One set of counters powers the objective, its live readout and settlement.
  const counters={
    air:['Air',r=>Math.floor((r.maxAir||0)*10)/10],
    bones:['Fractures',r=>r.fractures],pose:['Poses',r=>r.style?.poses],
    style:['Style',r=>r.style?.mult],bounce:['Rebounds',r=>r.style?.rebounds],
    moves:['Moves',r=>r.style?.seen?.size],trick:['Tricks',r=>r.tricks?.length],
    pins:['Pins',r=>r.pinCount],pane:['Glass',r=>r.glass?.size],
    shelf:['Shelves',r=>r.barnShelves],goods:['Goods',r=>r.barnGoods],
    combo:['Combo',r=>r.peakCombo],bail:['Perfect bail',r=>+!!r.huck],
    rail:['Handrail',r=>+!!r.surfaces?.has('Handrail')],
    boxes:['Boxes',r=>+!!r.surfaces?.has('Cardboard box')],
    grind:['Rail',r=>+!!r.surfaces?.has('Grind rail')],
    alarm:['Alarm',r=>r.alarms?.size],brush:['Brush',r=>r.hits?.['Wash brush']],
  };
  const goals={}, meters={};
  function goal(id,label,...tasks){
    const key='od'+id;
    const read=(i,r)=>Math.min(tasks[i+1],counters[tasks[i]][1](r)||0);
    goals[key]=[label,r=>read(0,r)>=tasks[1]&&(tasks.length===2||read(2,r)>=tasks[3])];
    meters[key]=r=>{
      const meter=i=>counters[tasks[i]][0]+' '+read(i,r)+'/'+tasks[i+1];
      return tasks.length===2?meter(0):meter(0)+' · '+meter(2);
    };
  }
  goal('Air','Stay airborne for 1 s','air',1);
  goal('Snap','Get 3 fractures','bones',3);
  goal('Pose','Hold an air pose','pose',1);
  goal('Bail','Perfect bail','bail',1);
  goal('Link','Reach 2× Style','style',2);
  goal('Bounce','Time a rebound','bounce',1);
  goal('Trick','Finish an air trick','trick',1);
  goal('Combo','Reach a 4× combo','combo',4);
  goal('Glass','Break a pane','pane',1);
  goal('Rail','Hit a handrail','rail',1);
  goal('Boxes','Hit a cardboard box','boxes',1);
  goal('Grind','Hit the skate rail','grind',1);
  goal('Alarm','Set off a car alarm','alarm',1);
  goal('Brush','Hit the brushes 3 times','brush',3);
  goal('Goods','Spill 8 goods','goods',8);
  goal('Pins','Drop 6 pins','pins',6);
  goal('Duo','Pose + 3 fractures','pose',1,'bones',3);
  goal('Stunt','Trick + rebound','trick',1,'bounce',1);
  goal('Variety','4 different moves','moves',4);
  goal('Pro','2 poses + a perfect bail','pose',2,'bail',1);
  goal('Strike','Drop 3 pins + 1 fracture','pins',3,'bones',1);
  goal('Checkout','Tip 1 shelf + pose','shelf',1,'pose',1);
  goal('Departure','Break a pane + 2× Style','pane',1,'style',2);
  goal('Window','Break a pane + rebound','pane',1,'bounce',1);
  goal('Encore','Drop 6 pins + 3× Style','pins',6,'style',3);
  goal('Cleanup','Spill 4 goods + 4 moves','goods',4,'moves',4);
  goal('Split','Drop 3 pins + pose','pins',3,'pose',1);
  goal('Restock','Spill 4 goods + rebound','goods',4,'bounce',1);
  goal('RedEye','Break a pane + perfect bail','pane',1,'bail',1);
  goal('Escalation','Break a pane + 3 moves','pane',1,'moves',3);
  const progress=(t,r)=>meters[t.stops.at(-1)[1]](r);
  const tips={
    odStrike:'Aim just off center with 90% power.',
    odRedEye:'Bail on orange. Steer toward the glass.',
    odEscalation:'Mix a loaded bail, a pose and a rebound near the glass.',
    odDeparture:'Load, bail and change poses on the way to the glass.',
    odWindow:'Aim for side glass. Tap Rebound after a hard hit.',
    odEncore:'Load before bailing, then mix poses and tricks.',
    odCleanup:'Aim down the center and mix four different moves.',
  };
  // Tell the rider which half of a boss they still need. Change the suggested
  // charge on a miss so a rematch doesn't simply repeat the previous line.
  function tip(stop,run,charge=0,pose='Pose',bounce='Bounce'){
    const id=stop[1];
    if(id==='odSplit'){
      if(run?.pinCount>=3)return 'Pins cleared. Hold '+pose+' in the air after you bail.';
      return (run?.style?.poses?'Pose counted. ':'Bail on orange and hold '+pose+'. ')+'Aim straight at 90% power.';
    }
    if(id==='odRestock'){
      if(run?.barnGoods>=4)return 'Goods spilled. Release '+pose+', then tap '+bounce+' at impact.';
      return (run?.style?.rebounds?'Rebound counted. ':'Tap '+bounce+' at impact. ')+'Aim at a shelf at 75% power.';
    }
    if(id==='odCheckout'){
      if(run?.barnShelves) return 'Shelf down. Bail and hold '+pose+' in the air for the missing pose.';
      const aim=charge>=.74&&charge<=.8?'Try 82% or bail a little earlier.':'Aim straight at 75% power.';
      return run?.style?.poses?'Pose counted. '+aim+' Clip a shelf.':aim+' Bail on orange and hold '+pose+'.';
    }
    if(id==='odStrike'&&run){
      if(run.pinCount>=3)return 'Pins cleared. Tap '+bounce+' on the rebound cue for a second hit.';
      if(run.fractures)return 'Fracture counted. '+tips.odStrike;
    }
    return tips[id]||'';
  }
  const specials={plaza:'Rail','loading-dock':'Boxes',skatepark:'Grind',garage:'Alarm',carwash:'Brush',barn:'Goods',airport:'Glass',mall:'Glass',bowling:'Pins'};
  const bosses=[['bowling','Strike'],['barn','Checkout'],['airport','Departure'],['mall','Window'],['bowling','Encore'],['barn','Cleanup']];
  const remixes=['Split','Restock','RedEye','Escalation'];
  const bossGoals=new Set([...bosses.map(([,goal])=>goal),...remixes].map(goal=>'od'+goal));
  function encounter(t,i){
    const slot=i<2?i:2+(i-2)%4;
    const [place,goal]=bosses[slot];
    // A separate stream keeps route choices and shop inventory independent.
    // In endless play, swap the target on each airport or mall rematch.
    const rematch=Math.floor(Math.max(0,i-2)/4)%2===1;
    const alt=t.rules>=4&&slot<4&&((seededRandom(t.key+':boss:'+slot)()<.5)!==rematch);
    return [place,alt?remixes[slot]:goal];
  }
  function routes(t){
    const n=t.stops.length+1, price=2000*n;
    const bossIndex=Math.ceil(n/5)-1;
    const [place,challenge]=encounter(t,bossIndex);
    if(n%5===0)return [[place,'od'+challenge,price*3,0,10]];
    const recent=t.stops.slice(-6).map(s=>s[0]);
    const expanded=t.rules>=3?[...venues,'furniture','trampoline','splash','midway','putt','royal','cinema','picnic',
      'superstore','court','cruise','wedding','studio','site','village','funeral']:venues;
    // Keep the exact candidate order for shared and saved rules 1–4 tours.
    if(t.rules>=5)expanded.push('scrapyard','lodge','museum');
    const left=expanded.filter(id=>!recent.includes(id)&&id!==place);
    const random=seededRandom(t.key+':road:'+n+':'+t.route.join(''));
    const pick=arr=>arr.splice(Math.floor(random()*arr.length),1)[0];
    const easy=n>20?['Duo','Link','Bounce','Combo']:n>10?['Pose','Bail','Link','Trick']:['Air','Snap','Pose'];
    const hard=n>20?['Pro','Stunt','Variety']:n>10?['Duo','Variety','Pro']:['Link','Bounce','Bail','Combo','Trick'];
    const branch=(pool,i)=>{
      const id=pick(left);
      const special=specials[id],prev=t.stops.at(-1)[1];
      const custom=special&&'od'+special!==prev&&(i&&n<=10?random()<.6:!i&&n>10&&n<=20&&random()<.4);
      const task=custom?special:pick(pool.filter(g=>'od'+g!==prev));
      return [id,'od'+task,price*(1+i),i,i?8:5];
    };
    return [branch(easy,0),branch(hard,1)];
  }
  const amount=v=>Number.isSafeInteger(v)&&v>=0?v:0;
  function record(){
    let data;
    try{data=JSON.parse(localStorage.getItem(KEY))}catch{}
    return {best:amount(data?.best),depth:amount(data?.depth),wins:amount(data?.wins),
      unlocks:Object.keys(unlocks).filter(id=>Array.isArray(data?.unlocks)&&data.unlocks.includes(id))};
  }
  function hasSave(){try{return !!localStorage.getItem(SAVE)}catch{return false}}
  function clearResume(){try{localStorage.removeItem(SAVE)}catch{}}
  let serial=0;
  function makeTrip(seed,unlocked,rules=5){
    return {kind:'overdrive',ride:'cart',name:'Overdrive',seed,rules,boughtAt:{},airSeconds:0,key:'od:'+seed,lives:3,cash:0,total:0,stars:0,hard:0,perks:[],
      unlocked,stops:[['plaza','odAir',2500,0,5]],hits:[],route:[0],result:null,saved:false,actions:[]};
  }
  function shared(seed,unlocked,rules=2){
    // Shared runs use the sender's initial shop unlocks only. Their inventory,
    // wallet, checkpoints and unlock records never become part of this save.
    if(typeof seed!=='string'||!/^[A-Z0-9]{1,12}$/.test(seed)||![1,2,3,4,5].includes(rules)||
      !Array.isArray(unlocked)||unlocked.length>Object.keys(unlocks).length||
      new Set(unlocked).size!==unlocked.length||unlocked.some(id=>!Object.keys(unlocks).includes(id)))
      return {ok:false,error:'This Overdrive link is invalid. Ask for a new link.'};
    if(hasSave())return {ok:false,error:'Finish your saved Overdrive tour first. Your checkpoint is still safe.'};
    return {ok:true,trip:makeTrip(seed,[...unlocked],rules)};
  }
  function begin(value){
    const random=typeof balanceSeed==='undefined'||balanceSeed===null?Math.random:seededRandom(balanceSeed+':od:'+serial++);
    const seed=String(value??'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,12)||Math.floor(random()*36**7).toString(36).toUpperCase().padStart(7,'0');
    clearResume();
    return makeTrip(seed,record().unlocks);
  }

  // Persist only inputs, never HTML, prices, goals, inventory or derived stats.
  // Rebuild with the original unlock set and the same rules. Replaying a save
  // must never post a score, count a win or replace the live checkpoint.
  function save(t){
    if(t.restoring)return;
    t.saved=false;
    if(t.result.lost){clearResume();return}
    const {seed,unlocked,actions,rules}=t;
    try{localStorage.setItem(SAVE,JSON.stringify({seed,unlocked,actions,rules}));t.saved=true}catch{clearResume()}
  }
  function resume(){
    try{
      const {seed,unlocked,actions,rules=1}=JSON.parse(localStorage.getItem(SAVE));
      if(![1,2,3,4,5].includes(rules))return null;
      if(typeof seed!=='string'||!/^[A-Z0-9]{1,12}$/.test(seed)||
        !Array.isArray(unlocked)||!unlocked.every(id=>Object.keys(unlocks).includes(id))||
        !Array.isArray(actions)||actions.length>50000)return null;
      const t=makeTrip(seed,unlocked,rules);
      t.restoring=true;
      for(const action of actions){
        if(Array.isArray(action)){
          const [score,hit]=action;
          if(t.result||amount(score)!==score||typeof hit!=='boolean')return null;
          if(action.length!==(rules===1?2:6))return null;
          const facts=action.slice(2);
          if(facts.some((v,i)=>amount(v)!==v||v>[3,5,5,7][i]))return null;
          settle(t,hit,score,facts);
          if(t.result.lost||!Number.isSafeInteger(t.total))return null;
        }else if(!(action===null?take(t):action==='@rent'?rentRide(t):typeof action==='string'?buy(t,action):choose(t,action)))return null;
      }
      if(!t.result)return null;
      delete t.restoring;
      t.saved=true;
      return t;
    }catch{return null}
  }
  function reward(t,stop){
    let value=stop[2];
    if(t.perks.includes('debt')&&!bossGoals.has(stop[1]))value*=stop[3]?2:.5;
    if(t.lives===1&&t.perks.includes('hazard'))value*=2;
    if(t.perks.includes('crashloan')&&!bossGoals.has(stop[1])&&!(stop[3]&&t.perks.includes('debt')))value/=2;
    if(t.ultimate==='scoreRush'&&bossGoals.has(stop[1]))value*=3;
    return t.coupon?value*2:value;
  }
  function pay(t,stop){
    const has=id=>t.perks.includes(id);
    const boss=bossGoals.has(stop[1]);
    const prior=t.hits[t.stops.length-(t.result?1:2)]===false;
    const wallet=stop[4]+(has('deadline')?(level(t,'deadline')===2?5:3):0)+(has('home')&&!boss&&!stop[3]?(has('union')?4:2):0)
      +(has('overtimePay')&&boss?6:0)+(has('reserve')&&t.lives===1?(has('clutch')?6:3):0)
      +(has('union')&&prior?4:0)+(has('dividend')?Math.min(4,Math.floor(t.cash/(has('overtimePay')?3:5))):0)+Number(has('receipt'))+(has('crashloan')?3:0)+
      (stop[3]&&has('hustle')?((t.hard%2?(level(t,'hustle')===2?6:4):0)+(has('receipt')?2:0)):0);
    return t.ultimate==='windfall'?wallet*2:wallet;
  }
  // Save the bounded physical observations used by the shop. Never accept
  // a computed price or extra cash from an imported game.
  function achieved(t,r){
    const id=t.stops.at(-1)[1];
    return goals[id][1](r)||!!(t.ultimate==='wild'&&!bossGoals.has(id)&&r.huck&&r.style?.signature);
  }
  function finish(t,r,score){
    if(t.result)return t.result;
    const cap=(v,n)=>Math.min(amount(Math.floor(v)),n);
    const facts=t.rules===1?[]:[cap(r.maxAir,3),cap(r.wrecks,5),cap(r.fractures,5),cap(r.smashChain?.best,7)];
    return settle(t,achieved(t,r),amount(score),facts);
  }
  function settle(t,hit,score,facts){
    const n=t.stops.length, stop=t.stops.at(-1), boss=n%5===0, won=n===10&&hit;
    const bonus=hit?reward(t,stop):0;
    const [air=0,wrecks=0,fractures=0,chain=0]=facts;
    const has=id=>t.perks.includes(id);
    // Consume each rewind once. Neither camera retries nor save restoration
    // can mint a second copy, since misses are in the action stream.
    const sector=Math.ceil(n/5);
    const free=!hit&&t.ultimate==='reset'&&t.rewoundSector!==sector;
    const rewind=free||(!hit&&has('rewind')&&(t.rewinds||0)<(has('bailout')?2:1));
    if(free)t.rewoundSector=sector;
    else if(rewind)t.rewinds=(t.rewinds||0)+1;
    const loot=hit?(t.ultimate==='windfall'?2:1)*((has('change')?Math.min(wrecks,level(t,'change')===2?5:3)+(has('scrap')?Math.max(0,chain-1):0):0)
      +(has('brittle')?fractures:0)):0;
    const gain=hit?pay(t,stop)+loot:!boss&&!rewind&&has('bailout')?1:0;
    // A boss miss is replayable and awards no carry-over bonus.
    if(!rewind&&(!boss||hit))t.airSeconds=air;
    const evolved=hit?t.perks.filter(id=>evolution(t,id)&&t.stars-t.boughtAt[id]===1).map(id=>perks[id][0]):[];
    const healed=hit&&boss&&t.ultimate==='rescue'&&t.lives<3;
    if(healed)t.lives++;
    if(hit){t.stars++;t.hard+=stop[3]}else if(!rewind)t.lives--;
    const lost=t.lives===0, retry=rewind||boss&&!hit&&!lost;
    if(!retry){t.coupon=false;delete t.rentalRide}
    if(rewind||boss&&!hit)score=0;
    t.hits[n-1]=hit;
    t.actions.push([score,hit,...facts]);
    t.total+=score+bonus;
    t.cash+=gain;
    const open=t.restoring?[]:updateRecord(t,n,hit,won);
    t.result={score,hit,bonus,sum:t.total,gain,loot,evolved,stars:t.stars,lives:t.lives,boss,won,lost,retry,rewind,healed,unlocks:open};
    if(!lost&&!retry)t.hand=draw(t);
    save(t);
    return t.result;
  }
  function updateRecord(t,n,hit,won){
    const stats=record(), open=[];
    stats.best=Math.max(stats.best,t.total);
    stats.depth=Math.max(stats.depth,n);
    if(won)stats.wins++;
    for(const [id,earned] of Object.entries({chiro:n===5&&hit,lastCall:t.hard>=2,overtime:won,hazard:n===15&&hit})){
      if(!earned||stats.unlocks.includes(id))continue;
      stats.unlocks.push(id);open.push(perks[id][0]);
    }
    try{localStorage.setItem(KEY,JSON.stringify(stats))}catch{open.length=0}
    return open;
  }
  const events=[
    ['Bloodmobile','The nurse says it grows back. Trade 1 life for $9.',-1,9,0],
    ['Back-alley clinic','A van with no plates. Pay $4 for 1 life.',1,-4,0],
    ['Security footage','Sell the clip for $7. Lose 5,000 points.',0,7,-5000],
    ['Buy the judges','They take tips. Pay $5 for 12,000 points.',0,-5,12000],
    ['Organ donor','Trade 1 life for 24,000 points.',-1,0,24000],
    ['Black market','Trade 1 life for ', -1,0,0,true],
  ];
  function allowed(t,[,,hp,cash,points]){
    return t.lives+hp>=1&&t.lives+hp<=3&&t.cash+cash>=0&&t.total+points>=0;
  }
  function draw(t){
    const n=t.stops.length, random=seededRandom(t.key+':shop:'+n);
    const pool=(t.rules===1?classic:t.rules===2?previous:t.rules===3?original:Object.keys(perks)).filter(id=>id!=='life'&&id!=='coupon'&&!t.perks.includes(id)&&(!(id in unlocks)||t.unlocked.includes(id)));
    const ids=[];
    function offer(filter){
      const options=pool.filter(filter);
      if(!options.length)return;
      const id=options[Math.floor(random()*options.length)];
      ids.push(id);pool.splice(pool.indexOf(id),1);
    }
    // Show a combination first. Prefer an active mechanic over a point
    // bonus, then deal a low-cost choice and a pre-boss legendary.
    const showcase=t.rules>=4&&n===1;
    if(showcase){
      // Every first clear pays enough to try a signature build. Leave one
      // normal slot so unlocked cards can still appear in the opening shop.
      if(presets[t.seed])offer(id=>id===presets[t.seed]);
      for(let i=ids.length;i<2;i++)offer(id=>!!featured[id]);
    }
    if(!showcase&&t.rules!==1)offer(id=>specialsFor(t).some(([a,b])=>id===a&&t.perks.includes(b)||id===b&&t.perks.includes(a)));
    if(!ids.length)offer(id=>link(t,id));
    if(n===2||showcase&&random()<.25)offer(id=>t.unlocked.includes(id));
    if(!showcase)offer(id=>!perks[id][2]);
    if((n+1)%5===0)offer(id=>perks[id][2]===2);
    while(ids.length<3&&pool.length)offer(()=>true);
    if(n>=10&&ids.length<3)ids.push('coupon');
    if(t.lives<3)ids.push('life');
    const shop=ids.map(id=>{
      const [name,desc,tier,path]=cardFor(t,id);
      const fee=(t.perks.includes('brittle')&&!t.perks.includes('payroll')?2:0)
        +(t.perks.includes('markup')&&!t.perks.includes('wholesale')?1:0)
        -(!tier&&t.perks.includes('wholesale')?1:0);
      const price=(id==='life'?7+Math.floor(n/5)*2:id==='coupon'?10:showcase&&featured[id]?Math.min(4,[4,6,9,3][tier]):[4,6,9,3][tier])+fee;
      return {id,name,desc,tier,path,price,sold:false};
    });
    const dest=routes(t);
    const chance=seededRandom(t.key+':event:'+n);
    let event=null;
    if(n%3===2||chance()<.25){
      const legendary=shop.find(item=>item.tier===2);
      const options=events.filter(row=>(!row[5]||legendary)&&allowed(t,row));
      if(options.length){
        const choices=options.length>1?options.filter(row=>events.indexOf(row)!==t.lastEvent):options;
        const row=choices[Math.floor(chance()*choices.length)];
        const [title,desc]=row;
        t.lastEvent=events.indexOf(row);
        event={id:t.lastEvent,title,desc:desc+(row[5]?legendary.name+'.':''),item:row[5]?legendary.id:null,taken:false};
      }
    }
    return {dest,shop,event,ults:ultimateDraft(t),boss:(n+1)%5===0};
  }
  function deal(t){
    const hand=t.hand;
    if(!hand)return null;
    for(const item of hand.shop){
      item.disabled=item.sold||item.price>t.cash||item.id==='life'&&t.lives===3;
      const matches=linked(t,item.id);
      item.link=matches.map(pair=>pair[2]+' · '+pair[3]).join(' · ');
      item.evolution=evolution(t,item.id)||'';
    }
    const e=hand.event;
    if(e){
      e.disabled=e.taken||!allowed(t,events[e.id])||t.perks.includes(e.item);
    }
    return hand;
  }
  function buy(t,id){
    if(typeof id==='string'&&id.startsWith('!')){
      const choice=id.slice(1);
      if(t.ultimate||!t.hand?.ults?.includes(choice))return false;
      t.ultimate=choice;
      t.hand.ults=[];
      t.actions.push(id);
      save(t);
      return true;
    }
    const item=deal(t)?.shop.find(s=>s.id===id);
    if(!item||item.disabled)return false;
    t.actions.push(id);
    item.sold=true;t.cash-=item.price;
    if(id==='life')t.lives++;
    else if(id==='coupon')t.coupon=true;
    else acquire(t,id);
    save(t);
    return true;
  }
  function take(t){
    const e=deal(t)?.event;
    if(!e||e.disabled)return false;
    const [, ,hp,cash,points]=events[e.id];
    t.actions.push(null);
    e.taken=true;t.lives+=hp;t.cash+=cash;t.total+=points;
    if(e.item){
      t.hand.shop.find(item=>item.id===e.item).sold=true;
      acquire(t,e.item);
    }
    t.result.sum=t.total;
    if(!t.restoring&&points>0)updateRecord(t,t.stops.length,false,false);
    save(t);
    return true;
  }
  function choose(t,index){
    if(!t.result||t.result.lost||!Number.isInteger(index))return false;
    if(t.result.retry){
      if(index!==0)return false;
    }else{
      if(!t.hand?.dest[index])return false;
      t.stops.push(t.hand.dest[index]);t.route.push(index);
    }
    t.actions.push(index);
    if(!t.restoring)clearResume();
    t.saved=false;t.hand=null;t.result=null;
    return true;
  }
  const BOSS_FX = {
    lockdown: ['Security Lockdown', 'Crosswind + tighter bail window', { wind: 2.4, window: .8 }],
    rush: ['Black Friday Rush', '1.15× launch speed · extra scatter', { speed: 1.15, scatter: 1.3 }],
    codeblue: ['Code Blue', 'Heavier gravity · +50% fracture pts', { grav: 1.22, frac: 1.5 }],
  };
  const BOSS_FX_KEYS = Object.keys(BOSS_FX);
  const RENTAL_RIDES = ['wheelchair', 'wagon', 'chair', 'gurney'];
  function bossFx(t, stage = t?.stops?.length) {
    if (!t || !stage || stage % 5 !== 0) return null;
    const rng = seededRandom((t.seed || '') + ':bossfx:' + stage);
    const id = BOSS_FX_KEYS[Math.floor(rng() * BOSS_FX_KEYS.length)];
    const [name, desc, mod] = BOSS_FX[id];
    return { id, name, desc, mod };
  }
  function rentalOffer(t) {
    const stage = (t?.stops?.length || 0) + 1;
    if (!t?.hand || !t.result || t.result.retry || t.result.lost || stage < 3) return null;
    const rng = seededRandom((t.seed || '') + ':ride:' + stage);
    const ride = RENTAL_RIDES[Math.floor(rng() * RENTAL_RIDES.length)];
    return { ride, price: 3 };
  }
  function rentRide(t) {
    const offer = rentalOffer(t);
    if (!offer || t.cash < offer.price || t.rentalRide) return false;
    t.actions.push('@rent');
    t.cash -= offer.price;
    t.rentalRide = offer.ride;
    save(t);
    return offer.ride;
  }

  const inventory=t=>t.coupon?[...t.perks,'coupon']:t.perks;
  return {begin,shared,stats,loadout,legendary:expandedPairs,specialsFor,presets,ultimates,achieved,bonuses,tip,goals,finish,deal,buy,take,choose,progress,pay,reward,record,hasSave,clearResume,resume,unlocks,perks,tiers,
    BOSS_FX, bossFx, rentalOffer, rentRide,
    perk:cardFor,names:t=>inventory(t).map(id=>perks[id][0]).join(' · '),
    manifest:t=>{
      const {active,items}=loadout(t);
      return (t.ultimate?'<div><b>◆ '+ultimates[t.ultimate][0]+'</b> '+ultimates[t.ultimate][1]+'</div>':'')+
        active.map(([,,name,effect])=>'<div><b>★ '+name+'</b> '+effect+'</div>').join('')+
        items.map(c=>'<div><b>'+c.name+(c.rank===2?' II':'')+'</b> '+c.desc+
          (c.next?' '+(c.rank===2?'Active upgrade':c.remaining+' more clear'+(c.remaining===1?'':'s'))+' · '+c.next:'')+'</div>').join('');
    }};
})();
