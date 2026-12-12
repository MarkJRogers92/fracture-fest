// Rules for the branching Circuit. Each hand is dealt once per stop on a
// separate random stream. Replaying a crash can't change the choices.
const Terminal = (() => {
  const perks = {
    lead: ['Lead Foot', 'Launch 25% faster.', 0, 'M5 28a23 23 0 0 1 46 0v9H5zM28 28l14-15-9 19a6 6 0 1 1-5-4M10 43h36v5H10z'],
    flyer: ['Frequent Flyer', '27% less gravity and 40% more steering power.', 0, 'M25 24 7 34v-8l18-14Q28-3 31 12l18 14v8L31 24v15l7 6v5l-10-3-10 3v-5l7-6Z'],
    scrap: ['Scrap Dealer', 'Earn 600 extra points for each prop you break.', 0, 'M8 18h40l-3 31H11ZM4 10h15l3-5h12l3 5h15v5H4Zm15 14v18h4V24Zm14 0v18h4V24Z'],
    stunt: ['Showboat', 'Double the points for every air trick.', 0, 'm28 3 7 16 17 2-13 12 4 18-15-10-15 10 4-18L4 21l17-2Z'],
    pinball: ['Human Pinball', 'Strong impacts build bounce, up to 3 hits.', 1, 'M34 3a12 12 0 1 0 .1 0M5 23l13 13 9-8 4 4-13 13L1 27Zm0 25h46v5H5Z'],
    butterfingers: ['Butterfingers', 'Loose props fly farther. Breakables give way sooner.', 1, 'M6 25h44v25H6ZM3 9l21 5v8L3 17ZM31 14l20-8 3 8-20 8ZM25 26v13l4-4 4 4V26Z'],
    laugh: ['Last Laugh', 'Hold Flail while falling for one extra lift per crash.', 1, 'M5 27a23 23 0 1 0 46 0 23 23 0 1 0-46 0M13 28h30a15 15 0 0 1-30 0M15 19l9-5v9zm17-5 9 5-9 4Z'],
    fraud: ['Insurance Fraud', 'New fracture diagnoses pay double.', 2, 'M6 8h44v40l-6-4-5 4-6-4-5 4-5-4-5 4-6-4-6 4ZM25 13v5h-6v11h12v4H19v4h6v4h6v-4h6V25H25v-3h12v-4h-6v-5Z'],
    cover: ['Unbreakable', 'Bank the full bonus for your next missed goal. One use.', 2, 'M28 3 49 11v16Q49 42 28 53 7 42 7 27V11ZM24 14v8h-8v8h8v8h8v-8h8v-8h-8v-8Z'],
  };
  const pairs = [
    ['lead','flyer','Jet stream','+4,000 for 1 s of air', r=>r.maxAir>=1,4000],
    ['laugh','stunt','Encore','+5,000 for lift and a trick', r=>r.secondWind && r.tricks.length>0,5000],
    ['pinball','fraud','Bad bounce','+6,000 for 3 fractures', r=>r.fractures>=3,6000],
    ['butterfingers','scrap','Lost luggage','+4,000 for a broken prop', r=>r.wrecks>0,4000],
    ['cover','lead','Fully insured','+3,000 for a perfect bail', r=>r.huck,3000],
    ['pinball','laugh','Double jump','+4,000 for lift and bounce', r=>r.secondWind && r.bounces>0,4000],
  ];
  const tiers = ['Common','Rare','Legendary','Cursed'];
  const places = ['loading-dock','skatepark','garage','carwash','mall'];
  let serial = 0;
  function begin() {
    const random = balanceSeed===null ? Math.random : seededRandom(balanceSeed+':terminal:'+serial++);
    return { name:'Terminal Velocity', ride:'cart', stops:[['plaza','bail',2500]], perks:[], random };
  }
  function deal(t) {
    if (t.hand) return t.hand;
    const pool = Object.keys(perks).filter(id=>!t.perks.includes(id));
    const draw = (arr, from=arr) => {
      const value = from[Math.floor(t.random()*from.length)];
      arr.splice(arr.indexOf(value),1);
      return value;
    };
    const n = t.stops.length, offers=[];
    const legendary=pool.filter(id=>perks[id][2]===2);
    if (legendary.length && (n===4 || t.random()<0.12*n)) offers.push(draw(pool,legendary));
    const linked = pool.filter(id=>pairs.some(([a,b])=>(id===a && t.perks.includes(b)) || (id===b && t.perks.includes(a))));
    if (linked.length) offers.push(draw(pool,linked));
    // Every hand has at least one rare or legendary option.
    const rare = pool.filter(id=>perks[id][2]===1);
    if (rare.length && !offers.some(id=>perks[id][2]>0)) offers.push(draw(pool,rare));
    while (offers.length<3) {
      const standard = pool.filter(id=>perks[id][2]<2);
      offers.push(draw(pool, standard.length ? standard : pool));
    }
    const left=places.filter(id=>!t.stops.some(s=>s[0]===id));
    const easy=['break','flight','bail'], hard=['trick','compound','combo'];
    const value=(n+1)*2500;
    const dest = n===4 ? [['airport','glass',20000]] : [
      [draw(left),draw(easy),value],
      [draw(left),draw(hard),2*value],
    ];
    return t.hand={offers,dest};
  }
  const names = t => t.perks.map(id=>perks[id][0]).join(' · ');
  function cards(t,deck=perks,links=pairs) {
    return deal(t).offers.map((id,i)=>{
      const [name,desc,tier,path]=deck[id];
      const linked=links.filter(([a,b])=>(id===a && t.perks.includes(b)) || (id===b && t.perks.includes(a)));
      return `<button class="tv-perk" data-perk="${id}" data-tier="${tier}" ${i?'':'data-pad-default'}>
        <svg viewBox="0 0 56 56" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${path}"/></svg>
        <span><small>${tiers[tier]}</small><strong>${name}</strong>${desc}
        ${linked.map(link=>`<em>${link[2]} · ${link[3]}</em>`).join('')}</span></button>`;
    }).join('');
  }
  function manifest(t,spent,deck=perks,links=pairs) {
    const list=t.perks.map(id=>`<div><b>${deck[id][0]}</b> ${id==='cover' && spent ? 'Used' : deck[id][1]}</div>`);
    for (const [a,b,name,effect] of links) if(t.perks.includes(a) && t.perks.includes(b)) list.push(`<div><b>${name}</b> ${effect}</div>`);
    return list.join('');
  }
  function bonuses(t,r,deck=perks,links=pairs) {
    const rows=[];
    if (t.perks.includes('stunt') && r.tricks.length) rows.push(['Showboat','Extra trick points',r.tricks.reduce((s,v)=>s+v.pts,0)]);
    if (t.perks.includes('scrap') && r.wrecks) rows.push(['Scrap Dealer',r.wrecks+' props',600*r.wrecks]);
    for(const [a,b,name,detail,test,pts] of links) if(t.perks.includes(a)&&t.perks.includes(b)&&test(r)) rows.push([name,deck[a][0]+' + '+deck[b][0],pts]);
    return rows;
  }
  function impact(dv) {
    if (!Circuit.has('pinball') || dv<3.5 || (RUN.bounces||0)>=3 || G.simT-(RUN.bouncedAt??-1)<0.20) return;
    RUN.bouncedAt=G.simT;
    RUN.bounces=(RUN.bounces||0)+1;
    for (const k of ORDER) RB[k].collider(0).setRestitution(.34+.13*RUN.bounces);
  }
  return {begin,deal,cards,names,manifest,bonuses,impact,perks,pairs};
})();
