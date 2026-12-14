import * as StudioRules from './modules/studio.mjs';

// A season is completely separate from a normal Career, Arcade score or tour.
// Only one receipt may settle a booking. Reloading resumes the same job.
const Studio=(()=>{
 const R=StudioRules, KEY='ff-studio-v1';
 let data, previous, actor=0, side=0, view='jobs', game=null, unsaved=false, locked=false;
 const dialog=document.createElement('dialog');
 dialog.id='production';dialog.setAttribute('aria-labelledby','sc-title');
 document.body.append(dialog);
 const css=document.createElement('style');
 css.textContent=`
 #production{width:min(790px,96vw);max-height:94dvh;max-width:96vw;border:1px solid #556b83;overscroll-behavior:contain;touch-action:pan-y;color:#f7f5e9;background:#0b1527;border-radius:17px;padding:0;box-shadow:0 30px 75px #02091480;scroll-padding-block:88px 14px;text-align:left}
 #production::backdrop{background:#020918d9}
 #production,#production button,.sc-paper{font:500 15px/1.4 Inter,system-ui;letter-spacing:normal}
 #production *{box-sizing:border-box}
 #production button{margin:0;min-height:43px;touch-action:manipulation;color:#eaf4ff;border:1px solid #41506a;background:#1d2a43;cursor:pointer;border-radius:9px;font-size:14px;font-weight:800;padding:9px 13px;transition:background-color .1s}
 #production button:enabled:hover{border-color:#fff;background:#2f4265}
 #production button:focus-visible{outline:3px solid white;outline-offset:2px}
 #production button[disabled]{cursor:default;opacity:.6}
 #production button[aria-pressed=true]{background:#152f39;border-color:#56e4ce;box-shadow:inset 0 0 0 1px #56e4ce}
 #production button.sc-action{font-weight:800;background:#ffcd46;border:none;color:#081423;box-shadow:inset 0 -3px #ce8025;min-height:47px;font-size:16px}
 #production button.sc-action:enabled:hover{background:#ffe67e}
 #production .sc-head{position:sticky;top:0;background:#0f2038;z-index:2;border-bottom:1px solid #44556f}
 #production .sc-head:before,.sc-paper:before{display:block;content:'';width:100%;height:9px;background:repeating-linear-gradient(-51deg,#0e1729 0 17px,#e6e7d7 17px 32px)}
 .sc-row{display:flex;align-items:center;justify-content:space-between;gap:10px}
 #production .sc-row.sc-title{padding:15px 19px 13px}
 #production h2,.sc-paper h2{font:400 clamp(22px,4vw,30px)/1 Bungee,Impact,sans-serif;padding:0;margin:0}
 #production .sc-k,.sc-paper .sc-k{display:block;font:800 11px/1.3 Inter,system-ui;text-transform:uppercase;color:#8ff5d9;letter-spacing:.12em;margin:0 0 4px}
 #production .sc-tabs{display:flex;padding:0 18px;gap:17px}
 #production .sc-tabs button{flex:0 1 auto;min-height:38px;border:0;background:none;border-radius:0;padding:5px 0 9px;color:#b9c9df;box-shadow:none;border-bottom:3px solid transparent}
 #production .sc-tabs button[aria-pressed=true]{color:#ffdc6d;border-color:currentColor}
 #production .sc-body{padding:16px 19px 20px}
 #production p,#report .sc-paper p{margin:7px 0 11px;line-height:1.45}
 #production b.sc-gold,.sc-gold{color:#ffdc6d}
 #production .sc-ledger,.sc-paper .sc-ledger{border-radius:10px;display:grid;grid-template-columns:1fr 1.2fr 1fr;border:1px solid #415372;background:#162740;padding:10px;margin-bottom:12px;text-align:center;align-items:center}
 .sc-ledger strong{font:400 clamp(16px,2.6vw,23px)/1.28 Bungee,Impact,sans-serif;color:#fff9ec}
 .sc-ledger>div+div{border-left:1px solid #48586f}
 #production .sc-notice{background:#482536;border:1px solid #f98581;color:#ffd9ce;border-radius:8px;padding:8px 11px}
 #production .sc-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-block:13px}
 #production .sc-job{padding:0;overflow:hidden;display:flex;flex-direction:column;text-align:left}
 #production .sc-job[aria-pressed=true]{outline:2px solid #68edd4;outline-offset:1px}
 .sc-art{position:relative;display:block;width:100%;height:90px;overflow:hidden}
 .sc-art svg{display:block;width:100%;height:100%}
 .sc-art:after{content:'';position:absolute;inset:25% 0 0;background:linear-gradient(transparent,#080e1bf0)}
 .sc-art>small{position:absolute;left:10px;bottom:7px;right:8px;z-index:1;color:white;font:800 13px/1.2 Inter;text-shadow:0 1px 4px #060a0f}
 #production .sc-job .sc-k{margin:0 0 6px;letter-spacing:.065em}
 #production .sc-job .sc-hard{color:#ffab97}
 .sc-job-info{display:flex;flex-direction:column;align-items:stretch;width:100%;flex:1;padding:11px 13px}
 .sc-job-info strong{font-weight:800;font-size:17px;flex:1;line-height:1.24}
 .sc-fee{display:block;font-size:15px;margin-top:7px;color:#ffdd76;font-weight:800}
 #production small.sc-faint,.sc-paper small.sc-faint{display:block;font:500 13px/1.44 Inter,system-ui;color:#c1d2e6}
 #production .sc-footer{display:flex;flex-wrap:wrap;gap:11px;align-items:center;margin-top:14px}
 #production .sc-footer>*{flex:1 1 155px}
 #production .sc-footer .sc-action{flex-grow:2}
 #production .sc-cast{display:flex;align-items:center;gap:12px;width:100%;margin:9px 0;text-align:left}
 #production .sc-cast svg,.sc-paper .sc-cast svg{width:58px;height:61px;flex:none;border-radius:9px}
 #production .sc-cast>span,.sc-paper .sc-cast>div{min-width:0;flex:auto}
 #production .sc-cast strong{display:block;font:800 16px/1.25 Inter}
 #production .sc-cast em,.sc-paper .sc-cast em{font:500 13px/1.35 Inter;color:#c5cee2}
 #production .sc-cast b{display:block;color:#9bfad9;font-size:13px;font-weight:800;margin-top:3px}
 #production .sc-cast b.sc-hurt{color:#ffbba1}
 #production .sc-cast .sc-tag{flex:none;text-align:right;margin:0;font-size:13px;color:#ffda66}
 #production h3{font:400 clamp(18px,3vw,23px)/1.1 Bungee,Impact,sans-serif;color:#ffda66;margin:14px 0 7px}
 #production .sc-film{background:linear-gradient(135deg,#74304d,#261837 75%);border:1px solid #90405f;border-radius:12px;padding:18px 22px;margin:13px 0}
 #production .sc-film h3{font:400 clamp(25px,5vw,42px)/1.06 Bungee;color:#ffda66}
 #production .sc-film em,.sc-paper .sc-film{font:400 20px/1.3 'Permanent Marker',sans-serif;color:#ffdc77}
 #production .sc-film p{font-size:16px}
 #production .sc-film button{margin-top:9px}
 #report .sc-board{width:min(650px,96vw);background:#0e1d33;border:1px solid #546881;padding:10px}
 #report .paper.sc-paper{background:#102139;color:#f9f7ed;max-height:calc(92dvh - 26px);padding:0 14px 13px}
 #report .sc-paper:before{margin-bottom:15px}
 .sc-paper .sc-cast{display:flex;align-items:center;gap:14px;margin:13px auto}
 .sc-paper .sc-cast b{color:#ffda66;font-size:17px}
 #report .sc-paper .sc-book{border-top:1px solid #455775;padding:8px 1px}
 #report .sc-paper .sc-book .sc-row{margin:4px 0;font-size:14px}
 #report .sc-paper .totals{position:static;background:#102139;border-top:1px solid #465873;padding-top:10px;gap:8px;margin-top:6px}
 #report .sc-paper .report-actions{width:100%;gap:8px;justify-content:flex-start;flex-wrap:wrap;display:flex}
 #report .sc-paper .banter-note,#report .sc-paper .banter-note strong{background:#102139;color:#cbd8ed;border-color:#67c5b0}
 #report .sc-paper #sc-next{order:-2}
 #report .sc-paper button.quiet{background:#33486b;color:#fff}
 @media(max-width:550px){
 #production .sc-row.sc-title{padding:11px 11px 6px}
 #production h2{font-size:20px}
 #production .sc-body{padding:11px 12px 15px}
 #production .sc-ledger,.sc-paper .sc-ledger{padding:8px 2px}
 #production .sc-tabs{gap:12px;padding:0 12px}
 #production .sc-k,.sc-paper .sc-k{font-size:10px;letter-spacing:.055em}
 #production .sc-tabs button{font-size:13px}
 #production .sc-grid{gap:8px}
 #production .sc-cast{padding:9px;gap:9px}
 #production .sc-cast>svg{width:45px;height:51px}
 #production .sc-cast .sc-tag{font-size:11px;max-width:61px}
 #production .sc-cast strong{font-size:14px}
 #production .sc-cast small.sc-faint{font-size:12px}
 .sc-art{height:59px}
 .sc-art>small{font-size:12px;left:7px;bottom:5px}
 .sc-job-info{padding:9px}
 .sc-job-info strong{font-size:15px}
 .sc-fee{font-size:13px;margin-top:5px}
 #production .sc-job small.sc-faint{font-size:12px}
 #production .sc-footer>*{flex-basis:126px}
 #production .sc-footer{gap:8px;margin-top:10px}
 #production .sc-film{padding:15px}
 }
 @media(max-width:375px){
 #production .sc-cast>svg{width:37px;height:42px}
 #production .sc-row.sc-title button{padding:6px}
 #production .sc-tabs{gap:9px}
 #production button{padding:7px;font-size:13px}
 #production .sc-k{letter-spacing:0}
 .sc-job-info{padding:7px}
 }
 @media(max-height:530px){#production .sc-head{position:static}#production{scroll-padding-block:10px}}
 `;
 document.head.append(css);
 const dollars=n=>(n<0?'−':'')+'$'+fmt(Math.abs(n));
 function portrait(i){
   const color=R.talent[i][5],skin=['#b66045','#eeaf7b','#bf7346','#874632','#ed9f77','#cc7342'][i];
   const eyes=i===1||i===3?'<path d="M12 29h38l-3 10H34l-2-5-3 5H16Z" fill="#15203a"/><path stroke="#aff" d="M16 32h11m9 0h9"/>':
     '<g fill="#fff"><ellipse cx="24" cy="33" rx="5" ry="6"/><ellipse cx="39" cy="33" rx="5" ry="6"/></g><path d="M25 32v3m15-3v3" stroke="#0c1427" stroke-width="4" stroke-linecap="round"/>';
   return `<svg viewBox="0 0 62 66" aria-hidden="true"><rect width="62" height="66" fill="${color}"/><path d="M0 51 62 5V0H0Z" fill="#fff" opacity=".21"/><path d="M3 66q2-14 21-15h14q19 2 21 15" fill="#132136"/><rect x="12" y="9" width="39" height="45" rx="16" fill="${skin}" stroke="#162038" stroke-width="3"/>
    <path d="M10 27V22a21 19 0 1 1 42 0v5Z" fill="#f4f4e5" stroke="#162038" stroke-width="3"/>
    <path d="M23 6q-5 5-5 18h7q0-17 6-19" fill="${color}"/><path fill="#15273a" d="M8 23h46v5H8z"/>
    ${eyes}<path stroke="#162038" stroke-width="2.4" stroke-linecap="round" fill="none" d="${['M25 43q6 8 13-2','M22 45q6-3 19-1','M26 43h11','M28 46l8-4','M24 42q6 9 15 0','M25 43l11 3'][i]}"/>
    ${i===1?'<path fill="#7b4224" d="M20 47q12-17 24-1l-10-1-2-2-3 2Z"/>':''}</svg>`;
 }
 const condition=c=>c.wear>=4?'Out next shoot':c.wear>=2?'Hurt · +50% copay':c.wear?'Sore · Fit to work':'Ready';
 const ledger=items=>`<div class="sc-ledger">${items.map(([k,v])=>`<div><span class="sc-k">${k}</span><strong>${v}</strong></div>`).join('')}</div>`;
 function movie(){
  const t=data.tour;
  return ledger([['Shoot',t.day+'/'+R.DAYS],['Cash',dollars(t.cash)],['Reputation',t.rep+' / '+R.TARGET]]);
 }
 function save(){
   if(locked)return;
   try{
     // A second tab must not replace a season that has already progressed.
     if(localStorage.getItem(KEY)!==previous){locked=true;return}
     const next=JSON.stringify(data);
     localStorage.setItem(KEY,next);previous=next;unsaved=false;
   }catch{unsaved=true}
 }
 function open(){
   if(dialog.open||G.state!=='title'||game)return;
   try{
     const raw=localStorage.getItem(KEY);
     if(!unsaved||locked){data=R.restore(raw);previous=raw;unsaved=locked=false}
   }catch{data??=R.fresh();unsaved=true}
   actor=0;side=0;view='jobs';
   draw();dialog.showModal();
   dialog.querySelector('[data-pad-default]')?.focus({preventScroll:true});
   dialog.scrollTop=0;
 }
 function scene(id,slot){
   const svg=document.querySelector('#course-picker [data-course="'+id+'"] svg.venue');
   return svg?svg.outerHTML.replaceAll('id="','id="sc'+id+slot+'-').replaceAll('url(#','url(#sc'+id+slot+'-'):'';
 }
 function roster(t){
   return `<small class="sc-faint">Work wears the cast down. One shoot off heals two marks. A hit adds $500 to future successes.</small>`+
    R.talent.map(([name,role,trait,quote,cost],i)=>{
     const c=t.cast[i],hire=!c&&t.cash>cost,ready=c?.wear<4;
     return `<button class="sc-cast" data-${c?'cast':'hire'}="${i}" ${c?'aria-pressed="'+(actor===i)+'"':''} ${!hire&&!ready?'disabled':''}>
      ${portrait(i)}<span><strong>${name} · ${role}</strong><em>“${quote}”</em><small class="sc-faint">${trait}</small>${c?`<b class="${c.wear>=2?'sc-hurt':''}">${condition(c)} · ${c.wear}/4 · ${c.hits} sold</b>`:''}</span>
      <span class="sc-tag">${c?actor===i?'✓ Cast':ready?'Select':'Resting':'Hire<br>'+dollars(cost)}</span></button>`;
    }).join('');
 }
 function hq(){
   return ledger([['Wins',data.wins],['Best cash',dollars(data.best)],['Film reels',data.reels]])+
    '<p>Keep these upgrades across seasons. Earn one reel per two jobs sold and three extra for a winning finale.</p>'+
    R.rooms.map(([room,desc],i)=>{
      const l=data.levels[i],full=l===3;
      return `<button class="sc-cast" data-room="${i}" ${full||data.reels<=l?'disabled':''}>
      <span><strong>${room} · ${l}/3</strong><small class="sc-faint">${desc}</small></span><span class="sc-tag">${full?'MAX':'Upgrade<br>'+(l+1)+' reel'+(l?'s':'')}</span></button>`;
    }).join('');
 }
 function deals(t){
   if(t.event>=0){
     const [title,story,a,b]=R.events[t.event];
     return movie()+`<div class="sc-film"><span class="sc-k">Between shoots · Pick one</span><h3>${title}</h3><p>${story}</p>
      <div class="sc-footer"><button data-choice="0" data-pad-default>${a[0]}</button><button class="sc-action" data-choice="1">${b[0]}</button></div></div>`;
   }
   if(t.ending){
     return movie()+`<div class="sc-film"><span class="sc-k">Season ${data.films} · ${t.sold} sold · +${t.paid} film reel${t.paid===1?'':'s'}</span>
       <h3>${t.ending==='win'?'Box office smash':t.ending==='closed'?'Studio closed':'Straight to video'}</h3>
       <p>${t.ending==='win'?'The next sequel is already over budget.':t.ending==='closed'?'Cash ran out. Alternate performers and try Hank for cheaper hospital visits.':'The finale needs a successful take and at least six reputation, including that job.'}</p>
       <button data-season class="sc-action" data-pad-default>Start next season</button></div>`+hq();
   }
   if(t.booked){
     const job=R.bids(t)[t.booked.side];
     return movie()+`<div class="sc-film"><span class="sc-k">On location · ${R.talent[t.booked.id][0]}</span><h3>${COURSES[job.venue].name}</h3>
       <p>${job.label}. ${job.hint}</p><button data-roll class="sc-action" data-pad-default>Resume shoot</button></div>`;
   }
   if(view==='hq')return hq();
   if(view==='crew')return movie()+roster(t);
   const options=R.bids(t),job=options[side],member=R.talent[actor],extra=t.perk==='double'?' · Fees doubled':t.perk==='cover'?' · Copay covered':'';
   return movie()+`<small class="sc-faint">${t.day===8?'Finale · ':''}Finish shoot 8 successfully with 6+ reputation and cash left.${extra}</small>
   <div class="sc-grid">${options.map(j=>`<button class="sc-job" data-bid="${j.side}" aria-pressed="${j.side===side}" ${j.side===side?'data-pad-default':''}>
    <span class="sc-art">${scene(j.venue,j.side)}<small>${COURSES[j.venue].name}</small></span>
    <span class="sc-job-info"><span class="sc-k ${j.side?'sc-hard':''}">${j.side?'Risky':'Standard'} · +${j.rep} rep</span>
    <strong>${j.label}</strong><span class="sc-fee">${dollars(j.fee+data.levels[2]*1000)} fee</span>
    <small class="sc-faint">Costs ${dollars(j.cost)} + copay</small></span></button>`).join('')}</div>
   <button class="sc-cast" data-tab="crew">${portrait(actor)}<span><strong>${member[0]} · ${condition(t.cast[actor])}</strong><small class="sc-faint">${member[2]}</small></span><span class="sc-tag">Cast ›</span></button>
   <p><b class="sc-gold">${R.sponsors[job.client][0]}</b> · ${R.sponsors[job.client][1]}</p>
   <small class="sc-faint">${job.hint} ${t.cast[actor].hits?'Success bonus '+dollars(t.cast[actor].hits*500)+'. ':''}${job.cost>=t.cash?'Warning! A miss would close the studio.':''}</small>
   <div class="sc-footer"><button class="sc-action" data-roll>Film ${job.side?'risky':'standard'} job</button></div>`;
 }
 function draw(focus){
   const t=data.tour,free=t&&!t.ending&&t.event===-1&&!t.booked;
   if(free&&!((t.cast[actor]?.wear??4)<4))actor=t.cast.findIndex(c=>c?.wear<4);
   const tabs=free?`<nav class="sc-tabs" aria-label="Company"><button data-tab="jobs" aria-pressed="${view==='jobs'}">Contracts</button><button data-tab="crew" aria-pressed="${view==='crew'}">Cast</button><button data-tab="hq" aria-pressed="${view==='hq'}">HQ · ${data.reels} reel${data.reels===1?'':'s'}</button></nav>`:'';
   const opening=`<div class="sc-film"><span class="sc-k">Season one · 8 shoots</span><h3>Bad for the knees.<br>Great for TV.</h3>
     <p>Land contracts, hire stunt doubles and keep the studio solvent. Sell the finale with at least six reputation to win.</p>
     <em>“Can we expense the ambulance?”</em>
     <div class="sc-footer"><button data-season class="sc-action" data-pad-default>Start my company</button></div></div>
     <small class="sc-faint">Only a successful take earns the fee. Every shoot costs money plus 5% of the medical bill, capped at $6,000 before cast modifiers. Progress saves on this device.</small>`;
   dialog.innerHTML=`<div class="sc-head"><div class="sc-row sc-title"><div><span class="sc-k">Backlot · Season ${data.films+(t?.ending?0:1)}</span><h2 id="sc-title">Stunt Company</h2></div>
     <button data-close>${free?'Save & exit':'Close'}</button></div>${tabs}</div>
     <div class="sc-body">${locked?'<p class="sc-notice">Your season changed in another tab. Close this panel and reopen to load it.</p>':(unsaved?'<p class="sc-notice">Storage unavailable. Progress lasts only in this tab.</p>':'')+(t?deals(t):opening)}</div>`;
   if(focus){
     const btn=dialog.querySelector(focus)||dialog.querySelector('[data-pad-default]')||dialog.querySelector('[data-close]');
     btn.focus({preventScroll:true});
     if(focus==='[data-pad-default]'||focus.includes('sc-tabs'))dialog.scrollTop=0;
     else btn.scrollIntoView({block:'nearest'});
   }
 }

 function pad(pad,pressed,just){
   UI.pad(pad,pressed,just);
   if(just(0))UI.press();
   else if(just(1)||just(9)){
     if(view!=='jobs'){view='jobs';draw('[data-pad-default]')}
     else dialog.close();
   }
 }
 dialog.addEventListener('keydown',e=>e.stopPropagation());
 dialog.addEventListener('click',e=>{
   const b=e.target.closest('button');
   if(!b||!dialog.open||b.disabled)return;
   const a=b.dataset,t=data.tour;
   if('close' in a){dialog.close();return}
   if(locked)return;
   let focus='[data-pad-default]';
   if('season' in a){R.begin(data,Math.floor(Math.random()*1e6));view='jobs';side=actor=0;save()}
   else if('choice' in a){R.choose(data,+a.choice);save()}
   else if(a.tab){view=a.tab;focus='.sc-tabs [aria-pressed="true"]'}
   else if('bid' in a){side=+a.bid;focus='[data-bid="'+side+'"]'}
   else if('room' in a){R.upgrade(data,+a.room);save();focus='[data-room="'+a.room+'"]:enabled'}
   else if('hire' in a||'cast' in a){
     const id=+(a.hire??a.cast);
     if(!t.cast[id]&&!R.hire(data,id))return;
     actor=id;view='jobs';save();
   }
   else if('roll' in a){
     if(!t.booked&&!R.book(data,side,actor))return;
     save();
     if(!locked){roll();return}
   }
   draw(focus);
 });
 function roll(){
   const t=data.tour;
   actor=t.booked.id;
   const job=R.bids(t)[t.booked.side];
   dialog.close();Home.close();chooseMode('arcade');enableGameAudio();
   game={job,course:activeCourse.id,ride:Vehicles.current.id,day:t.day,starting:true,done:false};
   Mutators.force([]);
   const slots=Dressing.SLOTS[job.venue]||[];
   Dressing.fixSet({id:job.venue,layout:Object.fromEntries(slots.map(s=>[s.id,'none']))});
   chooseRide('cart',false);chooseCourse(job.venue,true,false);
   showLayer('title',false);startRun();
   RUN.name=R.talent[actor][0];
   CM.shirt.color.set(R.talent[actor][5]);
   $('scorelbl').textContent=job.label.toUpperCase();
   const tips=job.hint.replaceAll('Pose',safetyKey('Shift','LT','Pose')).replaceAll('Bounce',safetyKey('Shift','LT','Bounce'))
     .replaceAll('Flail',safetyKey('Space','A','Flail')).replace(/(?:Tap )?Bail/g,'Tap '+safetyKey('Space','A','Bail'));
   HUD.hint(`<span class="tour-objective">Shoot ${t.day} · Aim for ${job.id==='smash'?'75':'90'}% power</span><div class="power-track"><div id="meter" aria-hidden="true"><i></i><b></b></div><span class="power-value" aria-hidden="true">0%</span></div><small class="key-hint">Hold ${safetyKey('Space','A','Charge')} to charge · ${tips}</small>`);
 }
 function guard(){
   if(!game)return false;
   if(game.starting){game.starting=false;return false}
   if(game.done&&G.state==='report'&&!Replay.active)advance();
   return true;
 }
 function leave(){
   if(!game)return;
   const {ride,course}=game;
   game=null;
   Mutators.force(null);Dressing.fixSet(null);
   chooseRide(ride,false);chooseCourse(course,true,false);
 }
 function advance(){
   if(!game?.done||Replay.active)return;
   openCoursePicker(true);open();
 }
 function finish(score){
   if(!game||game.done)return;
   const {job,day}=game,t=data.tour;
   const outcome=R.settle(data,RUN,score);
   if(!outcome)return;
   game.done=true;
   save();Replay.finish(score);
   const {hit,value,gross,extra,streak,medical,net}=outcome;
   const appearance = hit ? Premiere.appearance('studio', 2) : '';
   const performer=R.talent[actor],client=R.sponsors[job.client];
   const result=job.id==='air'?value+' s':job.id==='points'?fmt(score)+' pts':job.id==='smash'?value+' broken':hit?'Complete':'Missed';
   const feeLines=[['Contract',dollars(gross)],['Production','−'+dollars(job.cost)],['Medical copay',dollars(-medical)]];
   if(extra)feeLines.push([performer[1]+' bonus','+'+dollars(extra)]);
   if(streak)feeLines.push(['Experience bonus','+'+dollars(streak)]);
   $('report').innerHTML=`<div class="board sc-board"><div class="paper sc-paper" tabindex="-1">
     <span class="sc-k">Stunt Company · Shoot ${day}/${R.DAYS} · ${client[0]}</span>
     <h2>${hit?'Sold!':'Cut! No sale'}</h2>
     <p>${job.label} · ${result}${hit?' · +'+job.rep+' rep · '+appearance:''}</p>
     ${ledger([['Net',dollars(net)],['Cash',dollars(t.cash)],['Reputation',t.rep+' / '+R.TARGET]])}
     <div class="sc-cast">${portrait(actor)}<div><b>${performer[0]} · ${condition(t.cast[actor])}</b><small class="sc-faint">${fmt(score)} pts · ${RUN.injuries.length} ${RUN.injuries.length===1?'diagnosis':'diagnoses'} · Wear ${t.cast[actor].wear}/4</small></div></div>
     <div class="sc-book">${feeLines.map(([k,v])=>`<div class="sc-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
     ${locked||unsaved?'<p>Saving failed. '+(locked?'A different tab updated this season.':'Progress lasts only in this tab.')+'</p>':''}
     <div class="sc-film">${hit?'“'+client[2]+'”':job.hint}</div>
     <div class="totals"><div class="report-actions">
       <button type="button" class="btn" data-pad-default id="sc-next">${t.ending?'Season recap':t.event>=0?'Crew decision':'Next shoot'}</button>
       ${Replay.reportButtons()}<button type="button" class="quiet" id="coursesbtn">Exit studio</button>
     </div></div>
    </div></div>`;
   showReportLayer();
   $('sc-next').onclick=advance;
   $('sc-next').focus({preventScroll:true});
 }
 return {open,guard,finish,leave,pad,portrait,get active(){return !!game},get visible(){return dialog.open}};
})();
