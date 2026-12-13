// Crash Crown mixes both arcade disciplines. A stop's route and its reroll
// have separate seeds, so redrawing a hand cannot change any destinations.
const Championship = (() => {
  const venues = ['plaza','loading-dock','skatepark','garage','carwash','mall','bowling'];
  const goals = {
    spare:['Knock down 3 pins',r=>r.pinCount>=3],
    splitPins:['Knock down 7 pins',r=>r.pinCount>=7],
    doubleAct:['Pose + 2 fractures',r=>r.style.poses>0 && r.fractures>=2],
    crown:['Break a pane + reach 2× Style',r=>r.glass.size>0 && r.style.mult>=2],
  };
  const perks = {
    ...Terminal.perks,
    photo:['Photo Op','+3,000 for a pose and 2 fractures.',1,'M4 14h11l4-7h18l4 7h11v33H4ZM28 19a12 12 0 1 0 .1 0M28 24a7 7 0 1 1-.1 0M42 18h6v4h-6Z'],
    variety:['Variety Act','+1,500 for each new Style move after your second.',1,'M4 9h12v38H4Zm18 9h12v29H22Zm18-14h12v43H40Z'],
    house:['Bad Bet','High stakes pay triple instead of double. Miss and lose half this stop’s points.',3,'M4 12 42 4l10 40-38 8ZM16 19a4 4 0 1 0 .1 0M28 24a4 4 0 1 0 .1 0M40 29a4 4 0 1 0 .1 0'],
  };
  for (const id of ['battery','gymnast','spring','showtime']) {
    const [name,desc,tier,icon]=Risk.perk({kind:'stunt'},id);
    perks[id]=[name,desc,tier,Risk.icons[icon]];
  }
  const pairs = [
    ...Terminal.pairs,
    ['photo','fraud','Exhibit A','+6,000 for a signature and 3 fractures',r=>r.style.signature && r.fractures>=3,6000],
    ['photo','gymnast','Action shot','+4,000 for a pose and a trick',r=>r.style.poses>0 && r.tricks.length>0,4000],
    ['variety','showtime','Sold out','+7,500 at 5× Style',r=>r.style.mult>=5,7500],
    ['battery','variety','Marathon','+4,000 for 4 different moves',r=>r.style.seen.size>=4,4000],
    ['spring','pinball','Ricochet','+6,000 for two rebounds',r=>r.style.rebounds>=2,6000],
    ['spring','house','Double down','+5,000 for a rebound and 4 fractures',r=>r.style.rebounds>0 && r.fractures>=4,5000],
  ];
  let serial=0;
  function begin(){
    const key=balanceSeed===null?String(Math.random()):balanceSeed+':champion:'+serial++;
    return {kind:'champion', key, name:'Crash Crown', ride:'cart', perks:[], rerolls:2, stops:[['plaza','flight',2500]]};
  }
  function routes(t){
    const n=t.stops.length;
    if(n===9)return [['airport','crown',60000]];
    const random=seededRandom(t.key+':route:'+n);
    const draw=arr=>arr.splice(Math.floor(random()*arr.length),1)[0];
    // Complete a full lap before revisiting any venue. The last stop of
    // that lap is a mixed challenge whichever path the player took.
    const lap=t.stops.slice(n<7 ? 0 : 6);
    const left=venues.filter(id=>!lap.some(s=>s[0]===id));
    if(n===6)return [[left[0],left[0]==='bowling'?'spare':'doubleAct',35000]];
    const fresh=options=>draw(options.filter(id=>id!==t.stops.at(-1)[1]));
    const a=draw(left), b=draw(left);
    const standard=a==='bowling'?'spare':fresh(['flight','break','pose','bail']);
    const high=b==='bowling'?'splitPins':fresh(['compound','combo','link','bounce','trick']);
    const value=(n+1)*2500;
    return [[a,standard,value],[b,high,value*2,25]];
  }
  function offers(t,skip=[]){
    const n=t.stops.length;
    const random=seededRandom(t.key+':pick:'+n+':'+skip.length);
    const pool=Object.keys(perks).filter(id=>!skip.includes(id)&&!t.perks.includes(id));
    const hand=[];
    const draw=filter=>{
      const ids=pool.filter(filter);
      if(!ids.length)return;
      const id=ids[Math.floor(random()*ids.length)];
      pool.splice(pool.indexOf(id),1);
      hand.push(id);
    };
    if(n===4||n===9||random()<.18)draw(id=>perks[id][2]===2);
    draw(id=>pairs.some(([a,b])=>(id===a&&t.perks.includes(b))||(id===b&&t.perks.includes(a))));
    if(!hand.some(id=>perks[id][2]))draw(id=>perks[id][2]===1);
    while(hand.length<3 && pool.length)draw(()=>true);
    return hand;
  }
  function deal(t){
    return t.hand??={offers:offers(t),dest:routes(t)};
  }
  function reroll(t){
    if(!t.hand||!t.rerolls||t.hand.redrawn)return false;
    t.hand.offers=offers(t,t.hand.offers);
    t.hand.redrawn=true;
    t.rerolls--;
    t.choice=null;
    return true;
  }
  function preview(t,stop){
    if(!stop[3] || !(t.perks.includes('house')||t.choice==='house'))return stop;
    return [stop[0],stop[1],stop[2]*1.5,50];
  }
  function bonuses(t,r){
    const rows=Terminal.bonuses(t,r,perks,pairs);
    if(t.perks.includes('photo')&&goals.doubleAct[1](r))rows.push(['Photo Op','Pose + 2 fractures',3000]);
    const moves=r.style.seen.size;
    if(t.perks.includes('variety')&&moves>2)rows.push(['Variety Act',moves+' different moves',(moves-2)*1500]);
    return rows;
  }
  return {
    begin,deal,reroll,preview,goals,bonuses,perks,pairs,
    cards(t){deal(t);return Terminal.cards(t,perks,pairs)},
    manifest:(t,spent)=>Terminal.manifest(t,spent,perks,pairs),
    names:t=>t.perks.map(id=>perks[id][0]).join(' · '),
    perk:(t,id)=>perks[id],
  };
})();
