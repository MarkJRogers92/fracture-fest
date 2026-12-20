import { finales, rivalBoard, edition, parseDare, encodeDare } from './modules/headlines.mjs';

// Local scrapbook and opt-in, three-attempt challenges. A URL contains only
// enumerated rules and a target, never a replay, a name or a save.
const Hall=(()=>{
 const key='ff-hall-v1', modal=document.createElement('dialog');
 modal.id='ff-hall';modal.setAttribute('aria-labelledby','hh-title');
 const css=document.createElement('style');
 css.textContent=`
 #ff-hall{width:min(754px,96vw);max-height:92dvh;padding:0;border:1px solid #517395;border-radius:16px;background:#0c1729;color:#f7f9fc;box-shadow:0 14px 70px #000b;overscroll-behavior:contain;font:500 16px/1.45 Inter,sans-serif;touch-action:pan-y;text-align:left}
 #ff-hall::backdrop{background:#050815cf}
 #ff-hall *{box-sizing:border-box}
 #ff-hall button,#ff-hall input,#hh-open{font:800 14px/1.26 Inter,sans-serif;color:white;border-radius:8px;border:1px solid #4e6b88;background:#1b314c;padding:11px 13px;cursor:pointer;min-height:42px}
 #ff-hall button:hover,#hh-open:hover{background:#274c6e}
 #ff-hall :is(button,input):focus-visible{outline:3px solid #fff;outline-offset:2px}
 #ff-hall :is([aria-pressed=true],.hh-gold){background:#ffda55;color:#101b30;border-color:#ffdf59}
 #ff-hall .hh-top{position:sticky;top:0;z-index:1;background:#0e1e34;box-shadow:0 2px 10px #02091885;padding:16px 18px 13px}
 #ff-hall .hh-line{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
 #ff-hall .hh-top .hh-line{flex-wrap:nowrap;justify-content:space-between}
 #ff-hall .hh-tab{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
 #ff-hall .hh-tab button{flex:1;min-height:38px;padding:8px 6px}
 #ff-hall h2{font:400 clamp(19px,4vw,31px)/1.18 Bungee;margin:3px 0 0;color:#f6f5e9}
 #ff-hall .hh-eyebrow{font:800 12px/1.3 Inter;letter-spacing:.12em;color:#83eddc;text-transform:uppercase}
 #ff-hall main{padding:17px 18px 22px}
 #ff-hall p{margin:6px 0 14px}
 #ff-hall .hh-news{background:#fff4d6;color:#1b2032;border:1px solid #ceb985;padding:15px;margin:0 0 12px;box-shadow:inset 0 -5px #efdba7}
 #ff-hall .hh-news strong{display:block;letter-spacing:-.035em;font:900 clamp(22px,4vw,33px)/1.09 Georgia,serif;margin:9px 0}
 #ff-hall .hh-news small{display:block;font:800 12px/1.4 Inter;letter-spacing:.06em;text-transform:uppercase;border-bottom:3px double;padding-bottom:4px}
 #ff-hall .hh-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:13px 0}
 #ff-hall .hh-item{padding:14px;background:#132640;border:1px solid #35516d;border-radius:9px;color:#ccdaeb;font-size:14px}
 #ff-hall .won{background:linear-gradient(140deg,#243331,#123742);border-color:#338781}
 #ff-hall .hh-item b{display:block;color:white;font-size:16px;margin-bottom:5px}
 #ff-hall .won b{color:#ffe269}
 #ff-hall .hh-item i{display:block;color:#8cefdc;font:700 12px/1.5 Inter;letter-spacing:.06em;text-transform:uppercase;margin-top:5px}
 #ff-hall .hh-item button{margin-top:8px;display:block}
 #ff-hall #hh-url{flex:auto;min-width:0;width:100%;user-select:text;background:#071324;color:#bfeeff;margin-bottom:10px}
 #ff-hall .hh-status{color:#a9ffdc;margin-top:10px;font-size:14px}
 #report .hh-result{padding:8px 11px;margin:9px 0;font:700 14px/1.4 Inter;color:#173c4d;background:#daf0ec;border-left:4px solid #087775;display:flex;align-items:center;flex-wrap:wrap;gap:6px}
 #report .hh-result span{flex:1 1 96px;text-wrap:pretty}
 #report .hh-result button{padding:7px 9px;background:#163d50;color:white;border:0;border-radius:6px;font:800 13px/1.4 Inter;cursor:pointer;min-height:36px}
 @media(max-width:510px){#ff-hall .hh-grid{grid-template-columns:1fr}#ff-hall .hh-tab button{font-size:13px}#ff-hall .hh-top,#ff-hall main{padding:12px}#ff-hall .hh-tab{gap:4px}}
 @media(max-height:490px){#ff-hall .hh-top{position:relative}}
 `;
 document.head.append(css);document.body.append(modal);
 $('mode-drawer').querySelector('.alt-modes').insertAdjacentHTML('afterend','<button type="button" id="hh-open" aria-haspopup="dialog">Hall of Shame<small>Finishers · FF TV · Rivals</small></button>');
 $('hh-open').onclick=()=>open('finish');
 const count=n=>Number.isSafeInteger(n)&&n>=0?n:0;
 const free=()=>!!RUN?.aftertouch&&!Circuit.active&&!StuntSchool.current&&!LaneParty.active;
 let challenge=null, link=null, trigger=null, lastMsg='', saved=true;
 function histories(){
   let raw;try{raw=JSON.parse(localStorage.getItem(key))}catch{}
   return {
     medals:Object.fromEntries(finales.map(([title])=>[title,count(raw?.medals?.[title])]).filter(e=>e[1])),
     best:Object.fromEntries(Object.keys(COURSES).map(id=>[id,count(raw?.best?.[id])])),
     pages:Array.isArray(raw?.pages)?raw.pages.filter(o=>o&&typeof o.h==='string'&&Object.hasOwn(COURSES,o.c)&&typeof o.c==='string'&&count(o.t)&&o.t<9e15).slice(0,14):[],
     visits:count(raw?.visits),damage:count(raw?.damage),medical:count(raw?.medical),bones:count(raw?.bones),
     props:count(raw?.props),dareWins:count(raw?.dareWins)
   };
 }
 const unlocked=()=>Object.keys(histories().medals).length;
 const tally=(n,what)=>fmt(n)+' '+what+(n===1?'':'s');
 const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 function save(d){
    try{localStorage.setItem(key,JSON.stringify(d));saved=true;}catch{saved=false}
 }
 const slots=id=>Dressing.SLOTS[id]||[];
 function parse(v){
   const d=parseDare(v,Vehicles.list().map(x=>x.id),Object.keys(COURSES),Mutators.ORDER,id=>slots(id).length,Dressing.PROPS.length);
   if(d?.mods?.includes('chain') && (d.mods.length!==1 || !Object.hasOwn(ChainReaction.sets,d.c)))return null;
   return d;
 }
 const summary=d=>d.kind==='tour'?'Overdrive · '+d.seed+' · Beat '+fmt(d.goal)+' points by stop '+d.leg:
   COURSES[d.c].name+' · '+Vehicles.list().find(x=>x.id===d.ride).name+' · Beat '+(d.kind==='bill'?'$'+fmt(d.goal)+' in property damage':fmt(d.goal)+' course points');
 function makeLink(kind){
    const route=Circuit.overdriveRoute;
    const c=activeCourse.id;
    const fields=route?['tour',route.seed,route.unlocked,route.rules,Circuit.leg,0,Circuit.result.sum]:
      [kind,c,Vehicles.current.id,Mutators.active(),slots(c).map(s=>Dressing.PROPS.indexOf(Dressing.layout()[s.id])),Themes.on?1:0,kind==='bill'?RUN.property.total:RUN.shareScore];
    const fragment=encodeDare(fields);
    if(!parse(fragment))return '';
    return gameHome+fragment;
 }
 function invite(hash=location.hash){
   if(!hash.startsWith('#ff190='))return;
   if(G.state!=='title'||G.splash||document.querySelector('dialog[open]'))return;
   link=parse(hash);
   open('invite');
 }
 function leave(){
   if(!challenge)return;
   const d=challenge; challenge=null;
   if(d.kind==='tour')return;
   Mutators.force(null);Dressing.fixSet(null);Themes.set(d.normalTheme,false);
   chooseRide(d.oldRide,false);chooseCourse(d.oldCourse,true,false);
 }
 function accept(){
   const d=link;if(!d)return;
   chooseMode('arcade');Home.close();enableGameAudio();
   if(d.kind==='tour'){
     const answer=Circuit.startFromLink(d.seed,d.unlocks,d.rules);
     if(!answer.ok){$('hh-status').textContent=answer.error;return;}
     challenge={...d};modal.close();return;
   }
   modal.close();
   challenge={...d,normalTheme:Themes.on,oldCourse:activeCourse.id,oldRide:Vehicles.current.id,tries:0,best:0,done:false};
   chooseRide(d.ride,false,true);chooseCourse(d.c,true,false);
   Mutators.force(d.mods);Themes.set(!!d.theme,false);
   Dressing.fixSet({id:d.c,layout:Object.fromEntries(slots(d.c).map((s,i)=>[s.id,Dressing.PROPS[d.dress[i]]]))});
   showLayer('title',false);startRun();
 }
 function launched(){
   if(!challenge||challenge.kind==='tour'||challenge.done)return;
   challenge.tries++;if(challenge.tries>=3)challenge.done=true;
 }
 function startGuard(){
   if(!challenge||!challenge.done||challenge.kind==='tour')return false;
   openCoursePicker(true);return true;
 }
 function label(){
   const d=challenge;
   return !d?'':d.kind==='tour'?'BEAT '+fmt(d.goal)+' BY STOP '+d.leg:
     'BEAT '+(d.kind==='bill'?'$':'')+fmt(d.goal)+' · TRY '+Math.min(3,d.tries+1)+'/3';
 }
 function done(score){
   const d=challenge;
   if(!d)return '';
   if(d.kind==='tour'){
     if(!Circuit.overdrive||Circuit.overdriveRoute?.seed!==d.seed){challenge=null;return ''}
     if(Circuit.leg<d.leg&&score<=d.goal&&!Circuit.result.lost)return 'Overdrive · Beat '+fmt(d.goal)+' by stop '+d.leg;
     const win=score>d.goal;
     challenge=null;
     if(win){const h=histories();h.dareWins++;save(h)}
     return win?'Challenge won · '+fmt(score)+' points':'Challenge missed · Target '+fmt(d.goal);
   }
   const val=d.kind==='bill'?RUN.property?.total||0:score;
   d.best=Math.max(d.best,val);d.done=d.tries>=3||val>d.goal;
   if(val>d.goal){const h=histories();h.dareWins++;save(h)}
   const best=(d.kind==='bill'?'$':'')+fmt(d.best);
   return (val>d.goal?'Challenge won':d.done?'Challenge complete':'Try '+d.tries+'/3')+' · Best '+best+' / Beat '+(d.kind==='bill'?'$':'')+fmt(d.goal);
 }
 function finish(points){
    if(!free()||!RUN.style||RUN.finales)return;
    RUN.shareScore=points;
    RUN.backTable=!!((RUN.property?.table||RUN.hits['Food court table'])&&RUN.tricks.some(t=>t.name.includes('BACKFLIP')));
    RUN.finales=finales.filter(([, ,test])=>test(RUN)).map(f=>f[0]);
    const d=histories(),n=Object.keys(d.medals).length;
    const c=activeCourse.id,damage=RUN.property?.total||0;
    d.bones+=RUN.fractures;d.medical+=RUN.bill+4150;d.props+=RUN.property?.hits||0;d.damage+=damage;d.visits++;
    const news=PressClub.headline(RUN,d.visits)||edition(RUN,points);
    d.pages.unshift({c,t:Date.now(),h:news,s:points,p:damage});
    d.pages.length=Math.min(14,d.pages.length);
    const fresh=RUN.finales.filter(x=>!d.medals[x]);
    for(const k of RUN.finales)d.medals[k]=(d.medals[k]||0)+1;
    const rival=rivalBoard.find(([,id,goal])=>c===id&&d.best[c]<goal&&points>=goal);
    d.best[c]=Math.max(d.best[c],points);
    const reward=n<5&&n+fresh.length>=5?'Victory Lap Helmet':n===0&&fresh.length?'Checkered Scarf':'';
    const pressPay=PressClub.finish(points);
    d.pages[0].awards=[pressPay,RUN.pressReceipt?.fresh.length&&'Special edition · Open Covers',reward&&'New in Wardrobe · '+reward,fresh.length&&'Finisher · '+fresh.join(' + '),rival&&'Beat '+rival[0]].filter(Boolean).join(' · ');
    save(d);
    lastMsg=done(points)||(reward?'Unlocked '+reward:fresh.length?'New finisher ×'+fresh.length:rival?'Rival beaten':PressClub.breaking()||'In the news');
 }
 function report(){
    if(!RUN.finales&&!Circuit.overdrive)return;
    const tour=Circuit.overdrive;
    const msg=tour?done(Circuit.result.sum):lastMsg;
    const bar=document.createElement('div');bar.className='hh-result';
    const allow=tour?Circuit.result.sum>0:RUN.shareScore>0;
    bar.innerHTML=`<span>${esc(msg||(tour?'Challenge friends on this route':'The Fracture Gazette'))}${saved?'':' · Storage full'}</span>${tour?'':'<button id="hh-read" aria-haspopup="dialog">Gazette</button>'}${allow?'<button id="hh-share">'+(tour?'Share tour':'Challenge')+'</button>':''}`;
    const links=$('report').querySelector('.case-links');
    if (links) {
      if ((msg && msg!=='In the news') || !saved) {
        const update=bar.querySelector('span');
        update.className='hh-result case-update';
        $('report').querySelector('.case-progress').append(update);
      }
      links.append(...bar.querySelectorAll('button'));
    } else $('report').querySelector('.totals').after(bar);
    if(!tour)$('hh-read').onclick=()=>open('news');
    if(allow)$('hh-share').onclick=()=>open('share');
    if(challenge?.done&&$('againbtn'))$('againbtn').textContent='Finish';
 }
 function show(tab){
    const d=histories(),n=Object.keys(d.medals).length;
    const page=tab==='share'||tab==='damage'||tab==='invite';
    const title=page?'Beat my run':'Hall of Shame';
    const tabs=[['finish','Finishers'],['news','Gazette'],['rivals','Rivals'],['moves','Moves'],['tv','FF TV']];
    modal.innerHTML=`<div class="hh-top"><div class="hh-line"><div><div class="hh-eyebrow">Fracture Fest / Bad Decisions</div><h2 id="hh-title">${title}</h2></div><button type="button" id="hh-close">Close</button></div>${page?'':`<div class="hh-tab">${tabs.map(([id,label])=>`<button data-tab="${id}" aria-pressed="${id===tab}">${label}</button>`).join('')}</div>`}</div><main></main>`;
    const main=modal.querySelector('main');
    $('hh-close').onclick=()=>modal.close();
    for(const b of modal.querySelectorAll('[data-tab]'))b.onclick=()=>b.dataset.tab==='tv'?BadTV.open():show(b.dataset.tab);
    function card(name,detail,foot='',won=false){
      return `<div class="hh-item ${won?'won':''}"><b>${esc(name)}</b>${esc(detail)}<i>${esc(foot)}</i></div>`;
    }
    if(tab==='finish'){
      main.innerHTML=`<div class="hh-eyebrow">Trophy case · ${n} of ${finales.length}</div><p>${n>=5?'Both rewards unlocked in the Wardrobe.':n?'Earn '+(5-n)+' more for the Victory Lap Helmet.':'Earn a finisher to unlock the Checkered Scarf.'} One run can earn several.</p><div class="hh-grid">${finales.map(([name,desc])=>card(name,desc,d.medals[name]?'Earned × '+d.medals[name]:'Undiscovered',!!d.medals[name])).join('')}</div>`;
    }else if(tab==='news'){
      main.innerHTML=`<div class="hh-eyebrow">Free Arcade since 1.90</div><p>${tally(d.visits,'run')} · ${tally(d.bones,'fracture')} · ${tally(d.props,'object')} damaged<br>$${fmt(d.medical)} medical bills · $${fmt(d.damage)} property damage</p>`+(d.pages.length?d.pages.map(r=>`<article class="hh-news"><small>The Fracture Gazette · ${new Date(r.t).toLocaleDateString()}</small><strong>${esc(r.h.slice(0,100))}</strong>${COURSES[r.c].name} · ${fmt(count(r.s))} pts · $${fmt(count(r.p))} damage${typeof r.awards==='string'&&r.awards?'<p><b>'+esc(r.awards.slice(0,420))+'</b></p>':''}</article>`).join(''):'<p>Finish an Arcade crash to make the front page.</p>');
      PressClub.news(main);
    }else if(tab==='rivals'){
      main.innerHTML=`<div class="hh-eyebrow">Local rivals · ${d.dareWins} friend challenges won</div><p>Beat each rival’s score in free Arcade. Lasting bragging rights, very temporary health insurance.</p><div class="hh-grid">${rivalBoard.map(([name,id,goal,hint])=>card(name,COURSES[id].name+' · '+fmt(goal)+' pts. '+hint,(d.best[id]>=goal?'Beaten · ':'')+'Your best '+fmt(d.best[id]),d.best[id]>=goal)).join('')}</div><button id="hh-enter">Open a challenge link</button>`;
      main.insertAdjacentHTML('afterbegin',PressClub.rivals());
      $('hh-enter').onclick=()=>{link=null;show('invite')};
    }else if(tab==='moves'){
      const moves=typeof Freestyle==='undefined'?[]:Freestyle.guide();
      main.innerHTML=`<div class="hh-eyebrow">Arcade · Freestyle</div><p>Chain different moves for a bigger bonus. For airborne basics and guided practice, open the Stunt Book.</p><div class="hh-grid">${moves.map(([name,how,base])=>card(name,how,base+' pts')).join('')}</div>`;
    }else if(tab==='invite'){
      if(link&&G.state==='title'){
        const od=link.kind==='tour';
        const details=od?'Play the same starting route and shop pool. Your purchases and route choices are yours.':[
          link.mods.map(x=>Mutators.LIST[x].name).join(', '),link.theme?'After Hours':'',link.dress.some(Boolean)?'Fixed set':'',
          link.kind==='score'?'Three launches. Contract payouts excluded. Leave to end the challenge.':'Three launches. Property damage only. Leave to end the challenge.'].filter(Boolean).join(' · ');
        main.innerHTML=`<article class="hh-news"><small>Challenge received</small><strong>${esc(summary(link))}</strong>${esc(details)}</article><button class="hh-gold" id="hh-play">Accept challenge</button><div class="hh-status" role="status" id="hh-status"></div>`;
        $('hh-play').onclick=accept;
      }else if(G.state!=='title')main.textContent='Return to Courses and open Hall of Shame from All modes to play a friend’s link.';
      else{
        main.innerHTML='<p>Paste a Fracture Fest challenge link below. Only the game setup and target are loaded.</p><input id="hh-url" aria-label="Challenge link" maxlength="900"><button id="hh-check">Check challenge</button><div id="hh-status" class="hh-status" role="status"></div>';
        $('hh-check').onclick=()=>{const s=$('hh-url').value.trim();link=parse(s.slice(s.indexOf('#')));if(link)show('invite');else $('hh-status').textContent='That link is incomplete or invalid.'};
      }
    }else{
      const url=makeLink(tab==='damage'?'bill':'score');
      main.innerHTML=`<article class="hh-news"><small>${Circuit.overdrive?'Overdrive route':'Three tries in Arcade'} · Shared by link</small><strong>${esc(url?summary(parse(new URL(url).hash)):'Finish a scored run to share it.')}</strong>${Circuit.overdrive?'Your friend starts at stop 1 with the same route and shop pool.':tab==='damage'?'Hit the marked props to build up the bill.':'Course scores exclude contract payouts.'} Anyone with the link can play.</article>${url?'<input readonly id="hh-url" aria-label="Challenge link"><div class="hh-line"><button class="hh-gold" id="hh-copy">Copy link</button></div>':''}<div id="hh-status" class="hh-status" role="status"></div>`;
      if(url){
        $('hh-url').value=url;
        $('hh-copy').onclick=async()=>{
          const node=$('hh-url'),status=$('hh-status');
          node.focus();node.select();
          try{await navigator.clipboard.writeText(url);status.textContent='Link copied.'}catch{status.textContent='Link selected. Use Copy to share it.'}
        };
        if(!Circuit.active&&RUN.property?.total>0){
          $('hh-copy').insertAdjacentHTML('afterend','<button id="hh-kind">'+(tab==='damage'?'Challenge score':'Challenge property damage')+'</button>');
          $('hh-kind').onclick=()=>show(tab==='damage'?'share':'damage');
        }
      }
    }
    modal.scrollTop=0;
    if(modal.open)(modal.querySelector('[aria-pressed="true"]')||$('hh-close')).focus({preventScroll:true});
 }
 function open(tab){
   trigger=document.activeElement;
   show(tab);modal.showModal();Banter.stop();
 }
 modal.addEventListener('close',()=>{if(trigger?.isConnected&&!trigger.closest('[inert],.hidden'))trigger.focus({preventScroll:true})});
 modal.addEventListener('keydown',e=>e.stopPropagation());
 addEventListener('hashchange',()=>invite());
 function pad(pad,pressed,just){UI.pad(pad,pressed,just);if(just(0))UI.press();if(just(1)||just(9))modal.close()}
 return {finish,report,open,invite,accept,parse,makeLink,leave,label,startGuard,launched,unlocked,pad,get challenge(){return challenge},get visible(){return modal.open}};
})();
