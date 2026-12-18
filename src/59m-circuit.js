// Fixed and branching tours. Only accepted stops are banked. Retrying a stop
// replaces its provisional result. Existing course records keep the ordinary score.
const Circuit = (() => {
  const KEY = 'ff-circuit-v1';
  const goals = {
    ...Risk.goals,
    ...Championship.goals,
    compound: ['5 fractures', r => r.fractures >= 5],
    combo: ['Reach a 4× combo', r => r.peakCombo >= 4],
    bail: ['Perfect bail', r => !!r.huck],
    flight: ['1 second airborne', r => r.maxAir >= 1],
    trick: ['Land an air trick', r => r.tricks.length > 0],
    break: ['3 fractures', r => r.fractures >= 3],
    glass: ['Break a pane', r => r.glass.size > 0],
  };
  const routes = {
    street: { name: 'Street Heat', ride: 'cart', stops: [['plaza','bail'],['skatepark','trick'],['loading-dock','break']] },
    late: { name: 'Late Shift', ride: 'cart', stops: [['garage','flight'],['carwash','bail'],['mall','glass']] },
    medic: { name: 'Code Blue', ride: 'wheelchair', stops: [['mall','glass'],['plaza','flight'],['ramp','trick']] },
  };
  const choices = [['moon','bouncy'], ['rocket','glass']];
  const art = {
    moon: '<path d="M42 41A20 20 0 0 1 23 9a22 22 0 1 0 19 32Z"/><path d="m39 8 2 7 7 2-7 2-2 7-2-7-7-2 7-2Z"/>',
    bouncy: '<circle cx="36" cy="15" r="10"/><path d="M6 47h44M8 18q16 54 24 12" stroke="currentColor" fill="none" stroke-width="4" stroke-linecap="round"/>',
    rocket: '<path d="m9 24 12-4C30 8 39 6 50 6c0 11-2 20-14 29l-4 12-7-10-6-6Zm20-3a5 5 0 1 0 10 0 5 5 0 1 0-10 0M7 49l6-15 9 9Z" fill-rule="evenodd"/>',
    glass: '<path d="m5 22 11-14h24l11 14-23 28ZM28 9l-8 15 8 1-6 10 6 14 3-16 8-12-10-2 5-10Z" fill-rule="evenodd"/>',
  };
  const modal = $('circuit');
  const css = document.createElement('style');
  css.textContent = `
    #circuit .risk-links{grid-template-columns:1.24fr 1.24fr 1fr}
    #circuit .risk-links button{padding:7px 4px}
    #circuit #champion-card,#circuit .risk-hero.champion{color:#391325;background-color:#ff9780;border-color:#ffcab5}
    #circuit #champion-card svg{vertical-align:-.18em;width:1.23em}
    #circuit #stunt-card small,#circuit .risk-links small{margin:2px 0 0;display:block;font-size:10px}
    #circuit #champion-card small{color:#621f23}
    #circuit .crown-redraw{margin-top:12px;display:flex;justify-content:space-between;gap:10px;align-items:center;font-size:13px;color:#b8cce0}
    #circuit #crown-roll{font:800 14px Inter,system-ui;border:1px solid #8df5dc;border-radius:9px;padding:7px 15px;background:#10493f;color:#8df5dc}
    #circuit #crown-roll:hover{background:#1b625b;color:#fff}
    #circuit .tv-perk[data-tier="3"]{--ink:#ffae9b;background:linear-gradient(140deg,#862d40,#291c33 72%)}
    #circuit .tv-destinations em{display:block;margin-top:8px;font:800 12px/1.3 Inter,system-ui;color:#ffb29c}
    @media(max-width:620px){
      #circuit .risk-links{gap:5px}
      #circuit .risk-links svg,#circuit .risk-links span{display:none}
      #circuit .risk-links button{font-size:clamp(10px,2.95vw,13px)}
      #circuit #stunt-card small,#circuit .risk-links small{font-size:9px}
      #circuit #crown-roll{font-size:12px;padding-inline:9px}
    }
  `;
  css.textContent+=`
    #circuit #wreck-card{background:#fbae3b;color:#132239;display:flex;align-items:center;text-align:left;padding:10px 18px;gap:18px;position:relative;isolation:isolate;border-radius:10px;margin:0 0 12px;border:1px solid #ffdc74;width:100%;font:700 14px/1.25 Inter,sans-serif;overflow:hidden}
    #wreck-card:before{content:"";position:absolute;inset:0;z-index:-1;background:repeating-conic-gradient(from 11deg at 85% 75%,#ffcc57 0deg 12deg,transparent 12deg 27deg);mask-image:linear-gradient(to left,black,transparent 58%)}
    #wreck-card svg{width:16%;max-height:81px;flex:none}
    #wreck-card strong{display:block;font:clamp(17px,3.6vw,29px)/1.05 Bungee;letter-spacing:-.035em;margin:2px 0 4px}
    #circuit #wreck-card small{color:#73291e}
    #circuit #wreck-card:hover{background:#ffc456}
    #circuit .wr-lead{color:#e3ebf9;font:500 16px/1.45 Inter;margin:0 0 17px}
    #circuit .wr-lead b{color:#ffc356}
    .wr-select{display:grid;grid-template-columns:1fr 1fr;gap:12px}
    #circuit .wr-select button{border:1px solid #71849d;border-radius:9px;overflow:hidden;text-align:left;padding:0;background:#1d324b;color:white;font:500 14px/1.38 Inter;display:flex;flex-direction:column}
    #circuit .wr-select button:hover{background:#284361;border-color:#ffe48a}
    #circuit .wr-select svg{width:100%;height:100px;display:block;background:#0c1d31}
    .wr-select span{display:flex;flex-direction:column;align-items:flex-start;padding:12px 15px;flex:1}
    .wr-select b{font:400 20px/1.13 Bungee;letter-spacing:-.02em;margin:0 0 6px}
    .wr-select em,.wr-book em{color:#ffcf69;font:800 13px/1.3 Inter;display:block;padding:9px 0 0;margin-top:auto}
    .wr-book{margin-top:16px;border-top:1px solid #ffffff40;color:#d3dfeb;font:500 14px/1.4 Inter}
    .wr-book summary{cursor:pointer;color:#ffcf69;font-weight:800;padding:16px 0}
    .wr-book p{margin:0 0 12px}
    .wr-book div{border-top:1px solid #fff3;padding:11px 0}
    .wr-book :is(b,strong,span){display:block}
    .wr-book b{color:white;font-size:16px}
    .wr-book strong{color:#8bf7d6}
    #circuit .wr-routes{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    #circuit .wr-routes :is(#tv-start,#overdrive-card){background:#1c2d49;color:#fff;border:1px solid #536982;box-shadow:none;margin:0;text-align:left;padding:7px 12px;display:grid;grid-template-columns:27% 1fr;grid-template-rows:auto auto;gap:1px 10px;align-items:center}
    #circuit .wr-routes :is(#tv-start,#overdrive-card):hover {background:#2b405d}
    #circuit .wr-routes :is(#tv-start,#overdrive-card)>b,#circuit .wr-routes #tv-start small{display:none}
    #circuit .wr-routes strong{font:400 clamp(16px,2.4vw,20px)/1.1 Bungee;transform:none;letter-spacing:-.035em;color:#ffdc77;margin:0 0 3px;align-self:end}
    #circuit .wr-routes #overdrive-card strong{color:#cff98a}
    #circuit .wr-routes #overdrive-card svg,#circuit .wr-routes .tv-art{width:100%;grid-row:1/3;min-height:48px;border-radius:5px;clip-path:none}
    #circuit .wr-routes span:not(.tv-art){color:#e2eafa;padding:0;font:600 13px/1.25 Inter}
    #circuit .wr-routes #overdrive-card span{align-self:start}
    #circuit .wr-routes #tv-start>span:nth-child(2){grid-row:1/3}
    #circuit .wr-routes span:after{content:none}
    @media(max-width:600px){
      #circuit #wreck-card{padding:11px 8px;gap:7px;font-size:12px}
      #circuit #wreck-card strong{font-size:clamp(15px,4.2vw,20px)}
      #circuit .wr-routes :is(#tv-start,#overdrive-card){display:flex;justify-content:center;flex-direction:column;padding:8px 4px;gap:0;text-align:center}
      #circuit .wr-routes :is(#tv-start,#overdrive-card) :is(.tv-art,svg){display:none}
      #circuit .wr-routes strong,#circuit .wr-routes #overdrive-card span{align-self:center}
      #circuit .wr-routes span:not(.tv-art){font-size:12px}
      #circuit .wr-lead{font-size:14px}
      .wr-select{grid-template-columns:1fr;gap:9px}
      #circuit .wr-select button{flex-direction:row;font-size:13px}
      #circuit .wr-select svg{width:29%;height:auto;flex:none}
      .wr-select span{padding:10px}
      .wr-select b{font-size:17px;margin-bottom:3px}
      #circuit .wr-select small{font-size:10px}
      .wr-select em{padding-top:4px}
    }
`;
  document.head.append(css);
  let selected = 'street', trip = null, result = null, opener;
  const route = () => trip?.flight || trip?.wreck || routes[selected];
  const variant=()=>trip?.flight?.kind;
  const championship=()=>variant()==='champion';
  const overdrive=()=>variant()==='overdrive';
  const engine=()=>overdrive()?Overdrive:championship()?Championship:variant()?Risk:Terminal;
  const perkName=(t,id)=>variant()?engine().perk(t,id)[0]:Terminal.perks[id][0];
  const length = () => overdrive() ? Math.max(10,Math.ceil(route().stops.length/5)*5) : championship() ? 10 : trip?.flight ? 5 : 3;
  const has = id => !!trip?.flight?.perks.includes(id);
  const index = () => overdrive() ? route().stops.length-1 : trip.done.length;
  const bank = () => overdrive() ? route().total : trip ? trip.done.reduce((n, s) => n + s.score + s.bonus, 0) : 0;
  const goal = i => goals[route().stops[i][1]];
  const reward = i => route().stops[i][2] ?? (i+1) * 2500;
  const stake = i => route().stops[i][3] || 0;
  const insured = () => has('cover') && !trip.done.some(s=>s.covered);
  const goalText = () => {
    if(Wreck.active)return Wreck.goal;
    if(overdrive())return OverdriveUI.goal(route());
    const i=index(), loss=stake(i);
    return goal(i)[0]+' +'+fmt(reward(i))+(loss?(insured()?' · Insured':' · Miss −'+loss+'% this stop'):'');
  };
  const stop = i => COURSES[route().stops[i][0]];
  const rideName = () => route().ride === 'cart' ? 'Shopping cart' : 'Wheelchair';
  function records() {
    let data;
    try { data = JSON.parse(localStorage.getItem(KEY)); } catch {}
    const valid = {};
    for (const k of [...Object.keys(routes),'terminal','care','stunt','champion']) {
      const r = data?.[k];
      if (Number.isSafeInteger(r?.best) && r.best >= 0) valid[k] = { best:r.best, stars:Number.isInteger(r.stars) && r.stars>=0 && r.stars<=(routes[k]?3:k==='champion'?10:5) ? r.stars : 0 };
    }
    return valid;
  }
  // Reuse the small, hand-drawn venue pictures. SVG fill references must be
  // unique even when the original illustration is hidden in the title layer.
  let artSerial = 0;
  function picture(id) {
    const svg = document.querySelector('.course[data-course="'+id+'"] .venue').outerHTML;
    const prefix = 'tour-' + (++artSerial) + '-';
    return svg.replaceAll('id="','id="'+prefix).replaceAll('url(#','url(#'+prefix).replaceAll('href="#','href="#'+prefix);
  }
  function stopCard(i) {
    return `<div class="tour-stop">${picture(stop(i).id)}<b>0${i+1}</b><div><strong>${stop(i).name}</strong>
      <span>${goal(i)[0]} <em>+${fmt(reward(i))}</em></span></div></div>`;
  }
  function header(title, tag) {
    return `<header><div><small>${tag}</small><h2 id="tour-name">${title}</h2></div><button type="button" id="tour-back" class="quiet">Back</button></header>`;
  }
  function show(trigger) {
    if (!modal.open) {
      opener = trigger || (trip ? $('tour-next') : document.activeElement.closest('#mode-drawer button') || $('circuitbtn'));
      modal.showModal(); UI.sound('open');
    }
    modal.querySelector('[data-pad-default]')?.focus({preventScroll:true});
    modal.scrollTop=0;
  }
  function close() {
    modal.close();
    opener?.focus({preventScroll:true});
  }
  const crown='<path d="M3 11 15 23 26 5 37 23 49 11 43 37H9ZM10 41H42V47H10Z"/>';
  function menu() {
    const saved = records(), record = saved[selected];
    modal.innerHTML = header('Crash Circuit', 'Choose a tour') +
      `<button id="wreck-card" type="button" data-pad-default><svg viewBox="0 0 98 72" aria-hidden="true"><g transform="rotate(-9 47 38)">
        <rect x="10" y="27" width="73" height="41" rx="4" fill="#0c1d32"/><path stroke="#fff6da" d="M12 33H82 M12 20 82 7" stroke-width="12"/>
        <path stroke="#0c1d32" stroke-width="9" d="M15 26l7-14m10 11 7-14m10 11 7-14m10 11 7-14M23 39l-8-12m25 12-8-12m25 12-8-12m25 12-8-12"/>
        <path fill="#fdbb3c" d="m48 40 3 8 17-4-10 9 12 6-19-2-5 9-4-10-19 4 11-8-8-8 16 4z"/></g></svg>
        <span><small>Chain Reaction</small><strong>Three Takes, One Wreck</strong>Keep the damage between runs</span></button>
      <div class="wr-routes"><button id="tv-start"><span class="tv-art">${picture('airport')}</span><span><small>5 stops · 4 perks</small>
        <strong>Terminal Velocity</strong><span>${saved.terminal ? 'Best '+fmt(saved.terminal.best)+' '+ '★'.repeat(saved.terminal.stars) : 'Choose your route to the airport'}</span></span><b aria-hidden="true">➜</b></button>
      ${OverdriveUI.tile}</div>
      <div class="risk-links">
        <button id="champion-card"><svg viewBox="0 0 52 52" aria-hidden="true" fill="currentColor">${crown}</svg> Crash Crown <small>10 stops</small></button>
        <button id="stunt-card"><span>★</span> Stunt Circuit <small>5 stops</small></button><button id="book-btn">Stunt Book</button></div>
      <small class="tv-classics">Classic tours · 3 stops</small>` +
      `<div class="tour-tabs" role="group" aria-label="Circuit route">${Object.entries(routes).map(([id, r]) =>
        `<button data-tour="${id}" aria-pressed="${id===selected}">${r.name}</button>`).join('')}</div>
      <div class="tour-stops">${[0,1,2].map(stopCard).join('')}</div>
      <div class="tour-rules">Keep both boosts for the finale.</div>
      <footer><div><small>${rideName()}</small><strong>${record ? 'Best '+fmt(record.best)+' '+ '★'.repeat(record.stars) : 'All three goals +10,000'}</strong></div>
      <button class="btn" id="tour-start" data-pad-default>Start tour</button></footer>`;
    if (modal.open) modal.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
    else show();
  }
  // The pit stop can open on top of a report, or on the title when
  // resuming. A suspended tour only becomes active when a route is picked.
  let suspended=null, fromCircuit=false, seed;
  const driveTrip=()=>overdrive()?route():suspended;
  function overdriveMenu(trigger){
    if(trip || G.state!=='title')return;
    fromCircuit=trigger?.id==='overdrive-card';
    driveIntro(trigger);
  }
  function driveIntro(trigger){
    suspended=Overdrive.resume();
    modal.innerHTML=OverdriveUI.intro(suspended);
    show(trigger);
    $('od-seed').oninput=e=>{e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'')};
  }
  function pit(message=''){
    modal.innerHTML=OverdriveUI.pit(driveTrip(),picture,message);
    show();
  }
  function driveLaunch(t){
    modal.close();suspended=null;
    if(!trip){
      Home.route('arcade');enableGameAudio();
      trip={ride:Vehicles.current.id,course:activeCourse.id,done:[],mods:[],flight:t};
    }else trip.flight=t;
    launch();
  }
  function driveClick(b){
    const t=driveTrip();
    if(b.dataset.odCode){
      $('od-seed').value=b.dataset.odCode;
      b.closest('details').open=false;
      $('od-start').focus();
      UI.sound('step');
      return;
    }
    if(b.id==='od-start')seed=$('od-seed').value.trim();
    if(b.id==='od-start'&&suspended){
      modal.innerHTML=OverdriveUI.confirm(suspended);show();
    }else if(b.id==='od-start'||b.id==='od-replace'){
      driveLaunch(Overdrive.begin(seed));
    }else if(b.id==='od-resume'){
      if(!t.result.retry)pit();
      else if(Overdrive.choose(t,0))driveLaunch(t);
    }
    else if(b.dataset.odRoute!==undefined){
      if(Overdrive.choose(t,Number(b.dataset.odRoute)))driveLaunch(t);
    }else if(b.dataset.odBuy||b.id==='od-event'||b.id==='od-rent'){
      const shop=b.dataset.odBuy,rent=b.id==='od-rent',ok=rent?Overdrive.rentRide(t):shop?Overdrive.buy(t,shop):Overdrive.take(t);
      if(!ok){UI.sound('deny');return}
      UI.sound('step');
      const scroll=modal.scrollTop;
      pit(rent?'Rented ride · '+ok:shop?'Purchased · '+b.querySelector('strong').textContent:'Deal accepted');
      modal.scrollTop=scroll;
      if(overdrive()){
        $('report').querySelector('.od-report').outerHTML=OverdriveUI.report(t,result);
        $('report').querySelector('.totals>div:nth-child(2) .big').textContent=fmt(t.total);
        $('coursesbtn').textContent=t.saved?'Save & exit':'Exit tour';
      }
    }
  }
  function takes(){
    modal.innerHTML=header('Three Takes, One Wreck','Crash Circuit / Choose a set')+Wreck.intro(picture);
    show();
  }
  function shoot(id){
    if(trip||G.state!=='title'||!Object.hasOwn(leadSets,id))return;
    Home.route('arcade');modal.close();enableGameAudio();
    Wreck.start(id);
    trip={ride:Vehicles.current.id,course:activeCourse.id,done:[],mods:[],wreck:{name:'Three Takes',ride:'cart',stops:Array.from({length:3},()=>[id])}};
    launch();
  }
  function crownIntro(){
    const record=records().champion;
    modal.innerHTML=header('Crash Crown','Crash Circuit / Championship')+
      `<div class="risk-hero champion"><svg viewBox="0 0 52 52" aria-hidden="true" fill="currentColor">${crown}</svg>
       <div><b>10 stops</b>9 perks · 2 rerolls · Airport finale</div></div>
       <ol class="risk-rules">
         <li><b>Score crashes and stunts</b>Earn a star for each goal. Retry any stop before you move on. All ten stars pay an extra 75,000.</li>
         <li><b>Build a hand</b>Pick one perk between stops and keep it to the end. Pair perks for bonuses. Twice per tour you can redraw all three choices.</li>
         <li><b>Pick your stakes</b>Take a standard route or double the goal bonus. Miss on high stakes and lose 25% of that stop’s score. Banked points stay safe.</li>
       </ol>
       <footer><div><small>${record?'Tour best':'Start at'}</small><strong>${record?fmt(record.best)+' · '+record.stars+'/10 ★':'Civic Center Steps'}</strong></div>
       <button class="btn" id="risk-start" data-kind="champion" data-pad-default>Start tour</button></footer>`;
    show();
  }
  function intro(kind) {
    const safe=kind==='care', record=records()[kind];
    const art=safe?'<path d="M17 5h18v12h12v18H35v12H17V35H5V17h12Z"/>':'<path d="m25 2 7 15 18 2-13 12 4 18-16-9-16 9 4-18L0 19l18-2Z"/>';
    const tips=safe?[
      ['Keep one patient alive','Five stops on 100 HP. Miss the target and lose 14 extra HP. Gold heals 4. Reach airport arrivals alive to set a record.'],
      ['Optional · Zero Copay','On mat courses, tap Space / A or Send cart while rolling. Wreck the cart and earn a medal for +5,000.'],
      ['Time your recovery','Tap Shift / LT or Recover in flight to steady the rider and soften hits for 0.65 s. Still hold Brace when the ring turns green.'],
    ]:[
      ['Choose a launch','Hold Shift / LT or Load for 0.2 s, then bail. Add ↑ for Superman, ↓ for Cannonball or a side for Sidewinder.'],
      ['Chain poses and turns','Hold Shift / LT or Pose in flight. Add arrows to change pose. Switch to Space / A or Flail plus an arrow to rotate.'],
      ['Take a second flight','Release Shift / LT before impact. Tap it again on cue, or tap Bounce on touch. Mix moves for up to 6× Style. A signature adds 1,000 before the multiplier.'],
    ];
    modal.innerHTML=header(safe?'Critical Condition':'Stunt Circuit',safe?'Safety Trials / Emergency transfer':'Crash Circuit / Freestyle')+
      `<div class="risk-hero ${kind}"><svg viewBox="0 0 52 52" aria-hidden="true" fill="currentColor">${art}</svg>
      <div><b>${safe?'100 HP':'6× Style'}</b>${safe?'5 stops · 4 perks · Airport finale':'5 stops · 4 perks · Tricks only'}</div></div>
      <ol class="risk-rules">${tips.map(([title,copy])=>`<li><b>${title}</b>${Bindings.text(copy)}</li>`).join('')}</ol>
      <footer><div><small>${record?'Tour best':'Start at'}</small><strong>${record?fmt(record.best)+' '+ '★'.repeat(record.stars):'Civic Center Steps'}</strong></div>
      <button class="btn" id="risk-start" data-kind="${kind}" data-pad-default>Start tour</button></footer>`;
    show();
  }
  function book(){
    modal.innerHTML=header('Stunt Book','Arcade / Move list')+Style.book();
    modal.querySelector('#tour-back').setAttribute('data-pad-default','');show();
  }
  function draft() {
    if (!trip || !result || index() >= 2) return;
    const i = index();
    modal.innerHTML = header('Pick a boost', route().name+' / '+fmt(result.sum)+' pts') +
      `<div class="tour-dest">${picture(stop(i+1).id)}<div><small>Next · 0${i+2} / 03</small><strong>${stop(i+1).name}</strong>
      <span>${goal(i+1)[0]} +${fmt(reward(i+1))}</span></div></div>
      <div class="tour-rules">${i ? 'Stacks with '+Mutators.LIST[trip.mods[0]].name+' for the finale.' : 'Your pick stays on for both remaining stops.'}</div>
      <div class="tour-boosts">${choices[i].map((id,j)=>`<button data-boost="${id}" ${j?'':'data-pad-default'}>
        <svg viewBox="0 0 56 56" aria-hidden="true" fill="currentColor">${art[id]}</svg>
        <span><strong>${Mutators.LIST[id].name}</strong>${Mutators.LIST[id].detail}</span></button>`).join('')}</div>`;
    show();
  }
  function hand() {
    const t=trip.flight;
    const cards=engine().cards(t);
    const count=t.rerolls===1?'1 reroll':'2 rerolls';
    const redraw=championship()?
      `<div class="crown-redraw"><span>${t.rerolls?count+' left · '+(t.hand.redrawn?'Hand redrawn':'One per stop'):'Both rerolls used'}</span>
        ${t.rerolls&&!t.hand.redrawn?'<button id="crown-roll">Reroll all 3</button>':''}</div>`:'';
    modal.innerHTML=header('Pick a perk', 'Stop '+(index()+1)+' of '+length()+' · '+(variant()==='care'?result.hp+' HP · ':'')+fmt(result.sum)+' pts')+
      `<div class="tv-perks">${cards}</div>${redraw}
       <div class="tv-footer"><small>${t.perks.length?'On board':t.name}</small>${engine().names(t)||'Keep your picks through the airport finale.'}</div>`;
    show();
  }
  const preview = (t,stop) => championship()?Championship.preview(t,stop):stop;
  function destinations(id) {
    const t=trip.flight;
    t.choice=id;
    const last=index()===length()-2, gate=championship()&&index()===5;
    // The report we're about to bank can spend the one-use insurance.
    const covered=(insured() && !result.covered) || id==='cover';
    modal.innerHTML=header(last?'Final boarding':gate?'Lap finale':'Choose a route',perkName(t,id)+' · Stop '+(index()+2)+' of '+length())+
      `<div class="tv-destinations">${t.hand.dest.map(stop=>preview(t,stop)).map(([place,goalId,pts,loss],i)=>
        `<button data-destination="${place}" ${i?'':'data-pad-default'}>
        ${picture(place)}<span><small>${last?'Championship':gate?'Bonus challenge':loss?(loss===50?'High stakes · 3×':'High stakes · 2×'):i?'Double stakes':'Standard'}</small><strong>${COURSES[place].name}</strong>
        ${goals[goalId][0]} <b>+${fmt(pts)}</b>
        ${loss?`<em>${covered?'Unbreakable covers a miss':'Miss −'+loss+'% of this stop’s score'}</em>`:''}</span></button>`).join('')}</div>
        <div class="tv-footer"><small>On board</small>${engine().names(t) ? engine().names(t)+' · ':''}${perkName(t,id)}</div>`;
    show();
  }
  function launch() {
    result = null;
    Mutators.force(trip.mods);
    const rental = overdrive() && route().rentalRide;
    chooseRide(rental || route().ride, false, !!rental);
    chooseCourse(stop(index()).id, true, false);
    showLayer('title', false);
    startRun();
  }
  function begin(terminal = false) {
    if (trip || G.state !== 'title') return;
    Home.route(terminal==='care'?'safety':'arcade');
    modal.close(); enableGameAudio();
    if(terminal==='care'){Iron.end();Drill.end()}
    trip = { ride: Vehicles.current.id, course: activeCourse.id, done: [], mods: [], flight: terminal==='champion' ? Championship.begin() : typeof terminal==='string' ? Risk.begin(terminal) : terminal ? Terminal.begin() : null };
    launch();
  }
  function leave() {
    if (!trip) return;
    if(overdrive())OverdriveUI.clear();
    const prev = trip;
    if(trip.wreck)Wreck.leave();
    trip = result = null;
    Mutators.force(null);
    chooseRide(prev.ride, false);
    chooseCourse(prev.course, true, false);
  }
  function finish(score) {
    if (!trip) return '';
    if(trip.wreck){
      const {res,html}=Wreck.report(trip.done,score);
      result=res;
      return html;
    }
    if(overdrive()){
      result=Overdrive.finish(route(),RUN,score);
      return OverdriveUI.report(route(),result);
    }
    const i = index(), hit = goal(i)[1](RUN), last = i === length()-1;
    const covered = !hit && insured();
    const stars = trip.done.filter(s => s.hit).length + Number(hit);
    const sweep = last && stars === length() ? (championship() ? 75000 : trip.flight ? 25000 : 10000) : 0;
    const loss = hit || covered ? 0 : Math.round(score*stake(i)/100);
    const bonus = (hit || covered ? reward(i) : -loss) + sweep;
    const sum = bank() + score + bonus;
    result = {score, hit, bonus, sum, covered};
    let status = 'Stop '+(i+1)+' / '+length();
    if (last) {
      const key = variant() || (trip.flight ? 'terminal' : selected);
      const data = records(), old = data[key];
      const best = Math.max(old?.best ?? 0, sum);
      data[key] = {best, stars:Math.max(old?.stars ?? 0, stars)};
      try { localStorage.setItem(KEY,JSON.stringify(data)); status = !old || sum>old.best ? 'New tour best' : 'Best '+fmt(best); }
      catch { status='Tour complete · unsaved'; }
    }
    const cells = route().stops.map(([id], n) => {
      const s = n===i ? result : trip.done[n];
      return `<div class="tour-split ${n===i?'now':''}"><span>${stop(n).name}</span>
        <b>${s ? (s.hit?'★ ':'')+fmt(s.score+s.bonus) : '—'}</b></div>`;
    }).join('');
    return `<section class="tour-score" aria-label="Crash Circuit"><div><span>${route().name} · ${status}${championship()?' · '+stars+'/10 ★':''}</span><b>${fmt(sum)} pts</b></div>
      <div class="tour-splits${trip.flight?' tv-splits':''}">${cells}</div>
      ${trip.flight?.perks.length?`<div class="tv-inventory">${engine().names(trip.flight)}</div>`:''}
      <div>${hit ? goal(i)[0]+' +'+fmt(reward(i)) : covered ? 'Unbreakable +'+fmt(reward(i)) : 'Missed · '+goal(i)[0]}${loss?' · High stakes −'+fmt(loss):''}${sweep?' · Clean sweep +'+fmt(sweep):''}</div></section>`;
  }
  function finishCare(){
    const t=trip.flight, i=index(),last=i===4;
    const a=RUN.assessment=Safety.assess(activeCourse.id,RUN,G.furthestZ);
    const after=RUN.after=Risk.health(t,a,RUN);
    const target=RUN.safe?.target?.grade;
    RUN.copay=!!(RUN.cartWrecks&&a.passed);
    const rows=[
      [a.passed?a.medal+' medal':a.checkpointReached?'Target reached':'Target missed',({Gold:7000,Silver:5000,Bronze:3000})[a.medal]??(a.checkpointReached?1000:0)],
    ];
    if(Risk.onMat(RUN))rows.push([target==='bull'?'Bullseye':'On the mat',target==='bull'?4000:2000]);
    if(RUN.safe?.brace==='perfect')rows.push(['Perfect brace',2000]);
    if(RUN.copay)rows.push(['Zero Copay',has('salvage')?10000:5000]);
    for(const [name,,points] of Risk.bonuses(t,RUN))rows.push([name,points]);
    const hit=!!goal(i)[1](RUN), bonus=hit?reward(i):0;
    const lost=!after.hp, evacuated=last&&!lost&&a.checkpointReached;
    if(evacuated)rows.push(['Evacuation · '+after.hp+' HP × 100',after.hp*100]);
    const score=rows.reduce((s,row)=>s+row[1],0), sum=bank()+score+bonus;
    const stars=trip.done.filter(s=>s.hit).length+Number(hit);
    result={score,hit,bonus,sum,...after,lost};
    const data=records(), old=data.care;
    let status=lost?'Patient lost':evacuated?'Evacuated':last?'Missed evacuation':'Transfer ready';
    if(evacuated){
      data.care={best:Math.max(sum,old?.best||0),stars:Math.max(stars,old?.stars||0)};
      try{localStorage.setItem(KEY,JSON.stringify(data));status+=!old||sum>old.best?' · New best':' · Best '+fmt(data.care.best)}
      catch{status+=' · Unsaved'}
    }
    const advice=!a.checkpointReached?Safety.retry(activeCourse.id)+' Missing the target costs 14 HP.':
      !a.passed&&!SafetyMat.current?Safety.retry(activeCourse.id):
      !a.passed?`Tap ${safetyKey('Shift','LT','Recover')} in the air to cushion the hit. Hold ${braceKey()} on the green ring.`:
      RUN.copay?'Cart written off. Patient still under warranty.':
      SafetyMat.current?'Send the cart during the approach. Wreck it and earn a medal for Zero Copay.':'A Gold medal restores 4 HP.';
    Replay.finish(after.hp);
    $('report').innerHTML=`<div class="board"><div class="clip"></div><div class="paper" tabindex="-1">
      <header><div><div class="sub">Critical Condition · ${activeCourse.name} · ${i+1}/5</div><h2>${status}</h2></div></header>
      <div class="totals"><div><div class="lbl">VITALS</div><div class="big">${after.hp} HP</div></div>
      <div><div class="lbl">TOUR TOTAL</div><div class="big">${fmt(sum)}</div></div>
      <div class="report-actions"><button class="btn nextstage" id="tour-next" data-pad-default>${last||lost?'New tour':'Pick perk'}</button>
      <button id="againbtn" class="btn">Retry (R)</button>${Replay.reportButtons()}<button class="quiet" id="coursesbtn">Exit tour</button></div></div>
      <section class="tour-score care-summary"><div><span>${t.hp} HP − ${after.loss} damage${after.heal && t.hp-after.loss<100?' + '+Math.min(after.heal,100-t.hp+after.loss)+' healing':''}${after.revived?' · Revived':''}</span><b>${stars} / 5 ★</b></div>
      <div class="care-meter"><i style="width:${after.hp}%;background:${after.hp<=30?'#ff926c':'#70f5bd'}"></i></div>
      <div>${hit?'★ ':'Missed · '}${goal(i)[0]}${bonus?' +'+fmt(bonus):''}</div>
      <div class="tv-inventory">${Risk.names(t)||'No perks yet'}</div></section>
      <section class="safety-trial landing-card"><h3>${rows.map(([label,n])=>label+' +'+fmt(n)).join(' · ')}</h3>
      <ul class="landing-grades"><li><span>Damage</span><b>${a.burden} / ${a.budget}${a.severe?' · Severe':''}</b></li>
      ${SafetyAir.grades().map(([name,value,tone])=>`<li data-tone="${tone}"><span>${name}</span><b>${value}</b></li>`).join('')}</ul>
      <p class="trial-tip">${advice}</p></section></div></div>`;
    showReportLayer();bind();
  }
  function bind() {
    if (!trip) return;
    const btn = $('tour-next');
    if(trip.wreck){
      btn.onclick=()=>{
        if(!result)return;
        Wreck.accept(result);
        if(result.last)trip.done=[];else trip.done.push(result);
        launch();
      };
      btn.focus({preventScroll:true});
      return;
    }
    if(overdrive()){
      const again=$('againbtn');
      if(again){again.hidden=true;again.disabled=true;again.onclick=null}
      if(result.won)UI.sound('record');
      if(result.lost)btn.onclick=()=>driveLaunch(Overdrive.begin());
      else if(result.retry)btn.onclick=()=>{if(Overdrive.choose(route(),0))driveLaunch(route())};
      else btn.onclick=()=>pit();
      if(route().saved)$('coursesbtn').textContent='Save & exit';
      btn.focus({preventScroll:true});
      return;
    }
    btn.onclick = () => {
      if (!result.lost && index() < length()-1) trip.flight ? hand() : draft();
      else { trip.done = []; trip.mods = []; if (trip.flight) trip.flight=engine().begin(variant()); launch(); }
    };
    btn.focus({preventScroll:true});
  }
  function back() {
    if(modal.querySelector('.wr-select')){menu();$('wreck-card').focus()}
    else if(modal.querySelector('.od-view')){
      if(overdrive())close();
      else if(!modal.querySelector('#od-start'))driveIntro();
      else if(fromCircuit){menu();$('overdrive-card').focus()}
      else close();
    }
    else if (modal.querySelector('[data-destination]')) hand();
    else if (modal.querySelector('[data-kind="stunt"],[data-kind="champion"],.stunt-entry')) {
      const focus=$('risk-start')?$('risk-start').dataset.kind+'-card':'book-btn';menu();$(focus).focus();
    }
    else close();
  }
  modal.addEventListener('cancel',e=>{ e.preventDefault(); back(); });
  modal.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.target.id==='od-seed'&&e.code==='Enter'){
      e.preventDefault();$('od-start').click();return;
    }
    if(e.target.id==='od-seed'&&['ArrowLeft','ArrowRight'].includes(e.code))return;
    if (modal.querySelector('.stunt-entry,.od-view,.wr-select') && ['ArrowLeft','ArrowRight'].includes(e.code)) {
      e.preventDefault(); UI.move(e.code==='ArrowLeft'?-1:1,0); return;
    }
    if (['ArrowUp','ArrowDown'].includes(e.code)) {
      e.preventDefault(); UI.move(0,e.code==='ArrowUp'?-1:1); return;
    }
    if (!['ArrowLeft','ArrowRight'].includes(e.code)) return;
    if(document.activeElement.closest('.risk-links')){
      e.preventDefault(); UI.move(e.code==='ArrowLeft'?-1:1,0); return;
    }
    const buttons = [...modal.querySelectorAll('[data-tour],[data-boost],[data-perk],[data-destination]')];
    if(!buttons.length)return;
    let at = buttons.indexOf(document.activeElement);
    if (at===-1) at = buttons.findIndex(b=>b.getAttribute('aria-pressed')==='true');
    const next = buttons[(Math.max(0,at)+(e.code==='ArrowLeft'?-1:1)+buttons.length)%buttons.length];
    e.preventDefault();
    if (next.dataset.tour) next.click(); else next.focus();
  });
  modal.onclick = e => {
    const b = e.target.closest('button');
    if (!b || !modal.open) return;
    if (b.id==='tour-back') back();
    else if(b.id==='wreck-card')takes();
    else if(b.dataset.wreck)shoot(b.dataset.wreck);
    else if (b.id==='overdrive-card') overdriveMenu(b);
    else if (modal.querySelector('.od-view')) driveClick(b);
    else if (b.id==='champion-card') crownIntro();
    else if (b.id==='stunt-card') intro('stunt');
    else if (b.id==='book-btn') book();
    else if (b.id==='risk-start') begin(b.dataset.kind);
    else if (b.id==='tv-start') begin(true);
    else if (trip?.flight && result) {
      const t = trip.flight;
      if (b.id==='crown-roll' && championship() && Championship.reroll(t)) { hand(); return; }
      if (t.hand?.offers.includes(b.dataset.perk)) destinations(b.dataset.perk);
      const dest=t.hand?.dest.find(s=>s[0]===b.dataset.destination);
      if (!dest || !t.hand.offers.includes(t.choice)) return;
      modal.close();
      trip.done.push(result);
      if(t.kind==='care'){t.hp=result.hp;if(result.revived)t.used=true}
      t.perks.push(t.choice);
      t.stops.push(preview(t,dest));
      t.hand=t.choice=null;
      launch();
    }
    else if (b.dataset.tour && !trip) { selected=b.dataset.tour; menu(); }
    else if (b.id==='tour-start') begin();
    else if (trip && result && choices[index()]?.includes(b.dataset.boost)) {
      modal.close(); trip.done.push(result); trip.mods.push(b.dataset.boost); launch();
    }
  };
  $('carebtn').onclick = ()=>intro('care');
  $('circuitbtn').onclick = menu;
  return {
    get overdriveRoute(){
      if(!overdrive())return null;
      const {seed,unlocked,rules}=route();
      return {seed,unlocked:[...unlocked],rules};
    },
    startFromLink(seed,unlockIds,rules=2){
      if(trip||G.splash||G.state!=='title'||Career.viewing||isSafety()||Daily.active||LaneParty.active||StuntSchool.current||Tutorial.active)
        return {ok:false,error:'Return to the Crash Arcade menu to play this route.'};
      const result=Overdrive.shared(seed,unlockIds,rules);
      if(!result.ok)return result;
      driveLaunch(result.trip);
      return {ok:true};
    },
    get rentalRide(){return overdrive() && route().rentalRide},
    get bossFx(){return overdrive() ? Overdrive.bossFx(route()) : null},
    get overdriveKit(){return overdrive()?Overdrive.stats(route()):null},
    overdriveMenu,get overdrive(){return overdrive()},get lives(){return route().lives},
    get nextLabel(){return result?.lost?'New run':result?.retry?(result.rewind?'Rewind stage':'Retry boss'):result?.won?'Go endless':'Pit stop'},
    hud(){if(overdrive())OverdriveUI.hud(route(),RUN)},
    get championship(){return championship()},get variant(){return variant()},get care(){return variant()==='care'},get stunt(){return variant()==='stunt'},
    get hp(){return trip?.flight?.hp},get matKey(){return route().key+':'+index()+':'+activeCourse.id},
    finishCare,
    liveHp(){
      return Math.max(0,route().hp-Risk.injuryLoss(Safety.assess(activeCourse.id,RUN,G.furthestZ),route()));
    },
    get terminal(){return !!trip?.flight;}, get length(){return length();},
    manifest() {
      const panel = $('tv-manifest');
      panel.hidden = !trip?.flight;
      if (panel.hidden) return;
      if(overdrive()){panel.innerHTML=OverdriveUI.manifest(route());return}
      panel.innerHTML = `<strong>${route().name} · ${index()+1}/${length()} · ${fmt(bank())} pts</strong>
        <div>${goalText()}</div>` +
        engine().manifest(trip.flight,trip.done.some(s=>s.covered));
    },
    has, impact: Terminal.impact, bonuses: run=>engine().bonuses(trip.flight,run),
    get wreck(){return !!trip?.wreck},get active(){return !!trip;}, get open(){return modal.open;}, get leg(){return trip ? index()+1 : 0;},
    get result(){return result;}, get bank(){return bank();},
    goalText, shoot,
    onStart(){result=null;}, leave, finish, bind,
    pad(pad,pressed,just) {
      if (just(1)) back();
      else { UI.pad(pad,pressed,just); if (just(0) || just(9)) UI.press(); }
    },
  };
})();
