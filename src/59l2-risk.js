// Each trip owns its seed, route and provisional draft. Retrying never draws again.
const Risk = (() => {
  const icons = {
    plus:'M19 4h18v15h15v18H37v15H19V37H4V19h15ZM25 10v15H10v6h15v15h6V31h15v-6H31V10Z',
    pulse:'M28 51C-17 22 12-11 28 11 44-11 73 22 28 51ZM6 29h10l4-7 8 17 7-13 3 3h12v-5H40l-6-8-6 12-8-17-7 13H6Z',
    shield:'M28 3 50 11V26Q50 42 28 53 6 42 6 26V11ZM15 28l10 10 17-18-4-4-13 14-6-6Z',
    wing:'M2 9h40l-9 10H9Zm8 14h35l-9 10H18Zm9 14h34L34 52Z',
    star:'M28 1l8 17 18 3-13 13 3 19-16-9-17 9 4-19L2 21l18-3Z',
    bolt:'M24 2h22L30 23h16L13 55l9-24H8Z',
  };
  const decks = {
    care:{
      wrap:['Bubble Wrap','35% less impact in the first hard hit and its aftershocks.',0,'shield'],
      helmet:['Hard Hat','Head impacts lose 30% of their force.',0,'shield'],
      reflex:['Second Opinion','Recovery lasts twice as long.',0,'pulse'],
      brace:['Shock Absorber','Bracing takes another 20% off the hit.',0,'plus'],
      medic:['Field Medic','Heal 8 HP on a mat landing.',1,'plus'],
      salvage:['Scrapyard','Double the Zero Copay bonus.',1,'bolt'],
      stitch:['Stitches','Heal 5 HP for a perfect brace.',1,'pulse'],
      miracle:['Second Chance','Revive at 10 HP once per tour.',2,'plus'],
      harness:['Full Harness','Lose 25% less HP to injuries.',2,'shield'],
    },
    stunt:{
      flyer:['Frequent Flyer','27% less gravity and 40% more steering power.',0,'wing'],
      lead:['Lead Foot','Launch 25% faster.',0,'bolt'],
      battery:['Spare Battery','Air moves cost 30% less energy.',0,'plus'],
      gymnast:['Gymnast','Flip and roll 25% faster while flailing.',0,'wing'],
      pinball:['Human Pinball','Hard impacts build bounce up to three times.',1,'pulse'],
      stunt:['Showboat','Double the points for completed rotations.',1,'star'],
      laugh:['Last Laugh','Hold Flail while falling for one extra lift.',1,'bolt'],
      spring:['Double Dip','Earn a second rebound after another hit.',2,'wing'],
      showtime:['Headliner','Each new move adds 1× to Style instead of ½×.',2,'star'],
    }
  };
  const pairs=[
    ['medic','stitch','Outpatient','+4,000 on the mat with a perfect brace',r=>onMat(r)&&r.safe?.brace==='perfect'],
    ['salvage','wrap','Write-off','+4,000 for Zero Copay',r=>r.copay],
    ['reflex','brace','Steady hands','+4,000 for a recovery and perfect brace',r=>r.recovered&&r.safe?.brace==='perfect'],
    ['gymnast','stunt','Showstopper','+4,000 for two turns',r=>r.tricks.reduce((n,t)=>n+t.turns,0)>=2],
    ['spring','pinball','Ricochet','+4,000 for two rebounds',r=>r.style.rebounds===2],
    ['battery','showtime','Standing ovation','+4,000 at 4× Style',r=>r.style.mult>=4],
  ];
  const onMat=r=>['mat','bull'].includes(r.safe?.target?.grade);
  const goals={
    intact:['Earn a medal',r=>r.assessment.passed],
    split:['Zero Copay',r=>r.copay],
    silver:['Silver or better',r=>['Gold','Silver'].includes(r.assessment.medal)],
    spot:['Land on the mat',onMat],
    evac:['Reach arrivals alive',r=>r.assessment.checkpointReached&&r.after.hp>0],
    pose:['Hold an air pose',r=>r.style.poses>0],
    link:['Reach 2× Style',r=>r.style.mult>=2],
    bounce:['Time a rebound',r=>r.style.rebounds>0],
    encore:['Reach 3× Style',r=>r.style.mult>=3],
    feature:['Hit a signature combo',r=>!!r.style.signature],
  };
  let serial=0;
  function begin(kind){
    const key=balanceSeed===null?String(Math.random()):balanceSeed+':'+kind+':'+serial++;
    const care=kind==='care';
    return {kind, key, name:care?'Critical Condition':'Stunt Circuit', ride:'cart', perks:[], hp:100, used:false,
      stops:[['plaza',care?'intact':'pose',2500]], random:seededRandom(key)};
  }
  function link(t,id){
    return pairs.find(([a,b])=>(a===id&&t.perks.includes(b))||(b===id&&t.perks.includes(a)));
  }
  function deal(t){
    if(t.hand)return t.hand;
    const deck=decks[t.kind], pool=Object.keys(deck).filter(p=>!t.perks.includes(p));
    const draw=arr=>arr.splice(Math.floor(t.random()*arr.length),1)[0];
    const n=t.stops.length, offers=[];
    const offer=options=>{
      if(!options.length)return;
      const id=draw(options); offers.push(id); pool.splice(pool.indexOf(id),1);
    };
    if(n===4||t.random()<n*.12)offer(pool.filter(p=>deck[p][2]===2));
    offer(pool.filter(p=>link(t,p)));
    if(!offers.some(p=>deck[p][2]))offer(pool.filter(p=>deck[p][2]===1));
    while(offers.length<3){
      const basic=pool.filter(p=>deck[p][2]<2);
      offer(basic.length?basic:pool.slice());
    }
    const care=t.kind==='care', left=['loading-dock','skatepark','garage','carwash','mall'].filter(id=>!t.stops.some(s=>s[0]===id));
    const route=hard=>{
      const id=draw(left), mat=!['garage','skatepark'].includes(id);
      const options=care ? hard ? mat?['split','silver']:['silver'] : mat?['intact','spot']:['intact']
        : hard?['encore','feature']:['pose','bounce','link'];
      return [id,draw(options),(n+1)*(hard?5000:2500)];
    };
    return t.hand={offers,dest:n===4?[['airport',care?'evac':'encore',20000]]:[route(false),route(true)]};
  }
  function injuryLoss(a,t){
    return Math.ceil(Math.min(28,Math.ceil(a.burden*1.4)+(a.severe?8:0))*(t.perks.includes("harness")?.75:1));
  }
  function health(t,a,r){
    const has=id=>t.perks.includes(id);
    const trauma=injuryLoss(a,t);
    const loss=trauma+(a.checkpointReached?0:14);
    const heal=(a.medal==='Gold'?4:0)+(onMat(r)&&has('medic')?8:0)+(r.safe?.brace==='perfect'&&has('stitch')?5:0);
    let hp=Math.max(0,Math.min(100,t.hp-loss+heal));
    const revived=!hp&&has('miracle')&&!t.used;
    if(revived)hp=10;
    return {hp,loss,heal,revived};
  }
  function mitigation(part,v){
    if(v>=4)RUN.wrapStart??=G.simT;
    return (Circuit.has('wrap')&&G.simT-RUN.wrapStart<.2?.65:1)*
      (Circuit.has('helmet')&&part==='head'?.7:1)*(Circuit.has('brace')&&G.braced?.8:1)*
      (G.simT<RUN.coverUntil?.72:1);
  }
  const perk=(t,id)=>decks[t.kind][id];
  const names=t=>t.perks.map(id=>perk(t,id)[0]).join(' · ');
  function cards(t){
    return deal(t).offers.map((id,i)=>{
      const [name,desc,tier,icon]=perk(t,id),pair=link(t,id);
      return `<button class="tv-perk" data-perk="${id}" data-tier="${tier}" ${i?'':'data-pad-default'}>
        <svg viewBox="0 0 56 56" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${icons[icon]}"/></svg>
        <span><small>${['Common','Rare','Legendary'][tier]}</small><strong>${name}</strong>${desc}
        ${pair?`<em>${pair[2]} · ${pair[3]}</em>`:''}</span></button>`;
    }).join('');
  }
  const linked=t=>pairs.filter(([a,b])=>t.perks.includes(a)&&t.perks.includes(b));
  function manifest(t){
    return t.perks.map(id=>`<div><b>${perk(t,id)[0]}</b> ${id==='miracle'&&t.used?'Used':perk(t,id)[1]}</div>`).join('')+
      linked(t).map(p=>`<div><b>${p[2]}</b> ${p[3]}</div>`).join('');
  }
  function bonuses(t,r){
    const rows=linked(t).filter(p=>p[4](r)).map(([a,b,name])=>[name,perk(t,a)[0]+' + '+perk(t,b)[0],4000]);
    if(t.perks.includes('stunt')&&r.tricks.length)rows.push(['Showboat','Extra trick points',r.tricks.reduce((n,k)=>n+k.pts,0)]);
    return rows;
  }
  return {begin,deal,goals,icons,injuryLoss,health,mitigation,perk,names,cards,manifest,bonuses,onMat};
})();
