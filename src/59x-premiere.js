// Illustrated mode rail. Keep the original selectors and the course as the
// single source of truth, including keyboard, touch and pad navigation.
const Premiere=(()=>{
  const art={
    studio:`<g transform="rotate(-13 36 31)"><rect x="9" y="19" width="53" height="39" rx="4" fill="#101a33" stroke="#ffe49b" stroke-width="2"/><path d="M9 23h53M8 17l51-11" stroke="#fff1c6" stroke-width="8"/><path stroke="#27304e" stroke-width="8" stroke-dasharray="7 7" d="M9 23h53M8 17l51-11"/><path fill="#ffb634" d="m32 32 16 9-16 9z"/></g>`,
    save:`<g transform="rotate(18 34 32)" fill="none" stroke-width="12"><circle cx="35" cy="32" r="22" stroke="#ffefe1"/><circle cx="35" cy="32" r="22" stroke-dasharray="16 18.56" stroke="#ff5744"/></g><path stroke="#fff" stroke-width="5" d="M35 24v16m-8-8h16"/>`,
    party:`<g transform="rotate(-13 40 32)"><path fill="#fff2da" d="M12 17q18-9 45 0l8 29q0 13-12 7L42 42H29L17 53Q4 60 5 44Z"/><path stroke="#362354" stroke-width="6" d="M23 20v18m-9-9h18"/><circle cx="47" cy="31" r="4" fill="#f34860"/><circle cx="55" cy="23" r="4" fill="#00bea5"/></g>`
  };
  const data={
    studio:['Stunt Company','Run the studio','#ffbb42','#862d23',()=>Studio.open()],
    save:['Crash & Rescue','Undo the damage','#7df2db','#0d5a61',()=>DoubleTake.open()],
    party:['Party Play','2–8 • Ghost races','#f6b5ff','#692682',()=>Party.open()]
  };
  function tile(id,k,top=false){
    const [name,desc,color,night,on]=data[k];
    const el=document.createElement('button');el.type='button';el.id=id;
    el.setAttribute('aria-haspopup','dialog');
    el.className='premiere '+k+(top?' featured':'');
    el.style.setProperty('--ink',color);el.style.setProperty('--back',night);
    el.innerHTML=`<svg viewBox="0 0 70 66" aria-hidden="true">${art[k]}</svg><span><b>${name}</b><small>${desc}</small></span>`;
    el.onclick=()=>{Home.close(true);if(Career.viewing)chooseMode('arcade');on()};
    return el;
  }
  const SPOTLIGHTS = [
    ['studio', 'Stunt Company', 'Sell a shoot', () => Studio.open()],
    ['barn-wreck', 'Bulk Barn 3-Take', 'Finish three takes', () => Circuit.shoot('barn')],
    ['save', 'Crash & Rescue', 'Reduce damage', () => DoubleTake.open()],
    ['party', 'Party Play', 'Finish a local match', () => Party.open()],
  ];
  function todaySpotlight() {
    const h = [...Daily.dateKey()].reduce((a, c) => (a * 33 + c.charCodeAt(0)) >>> 0, 5381);
    return SPOTLIGHTS[h % SPOTLIGHTS.length];
  }
  // Eligibility follows the mode played, even when launched through All modes.
  // Lock the date at the start of a take, so retries on a rescue keep one reward cap.
  const bonus = (mode, credits) => RUN.spotlight === mode ? Math.round(credits / 2) : 0;
  function appearance(mode, credits) {
    const extra = bonus(mode, credits);
    const paid = Gear.grant(credits + extra);
    return '+' + paid + ' Gear credits' + (extra ? ' · Tonight on FF TV (+50%)' : '');
  }
  const tonight = document.createElement('button');
  tonight.type = 'button'; tonight.id = 'tonight-pill';
  function refreshSpotlight() {
    const [id, name, task, open] = todaySpotlight();
    if (tonight.dataset.show === id) return;
    tonight.dataset.show = id;
    tonight.innerHTML = `<em>TONIGHT ON FF TV</em><b>${name}</b><small>${task} · +50% Gear credits</small>`;
    tonight.onclick = () => { Home.close(true); open(); };
  }
  refreshSpotlight();
  document.addEventListener('visibilitychange', refreshSpotlight);
  setInterval(refreshSpotlight, 60000);
  $('overdrivebtn').after(tile('company-feature','studio',true),tile('save-feature','save',true));
  $('company-feature').hidden = true;
  $('save-feature').hidden = true;
  tonight.hidden = true;
  document.querySelector('#title .tv-head').after(tonight);
  const drawer=$('mode-drawer'), back=drawer.querySelector('.drawer-back');
  const details=document.createElement('dialog');
  details.id='mode-brief';details.setAttribute('aria-labelledby','brief-title');
  details.innerHTML='<header><h2 id="brief-title"></h2><button type="button" data-back>Back</button></header>';
  document.body.append(details);
  details.append($('special-play'),$('skill-choice'));
  details.querySelector('header button').setAttribute('aria-label','Back to all modes');
  const chainMenu=document.createElement('section');
  chainMenu.id='chain-menu';chainMenu.hidden=true;
  chainMenu.innerHTML='<p>Hit the striped beam to release the wrecking ball. Bring down the catwalk and keep hitting debris within 1.4 seconds for up to <b>5× points</b>.</p><div></div>';
  details.append(chainMenu);
  const names={chain:'Chain Reaction',day:'Daily Shift',drill:'Daily Drill',iron:'Iron Patient',skill:'Skill Run'};
  let trigger=null;
  function play(mode,start){
    if(details.open)details.close();
    Home.route(mode);start();
  }
  function previews(){
    refreshSpotlight();
    $('special-play').innerHTML='';
  }
  function brief(key,button){
    trigger=button;
    $('brief-title').textContent=names[key];
    chainMenu.hidden=key!=='chain';
    if(key==='chain'){
      const list=chainMenu.querySelector('div');
      list.replaceChildren();
      for(const [id,set] of Object.entries(ChainReaction.sets)){
        const b=document.createElement('button');
        b.type='button';b.dataset.chain=id;
        b.style.setProperty('--mark','#'+set.color.toString(16).padStart(6,'0'));
        b.innerHTML='<strong>'+set.name+'</strong><small>'+COURSES[id].name+'</small>';
        b.onclick=()=>play('arcade',()=>{
          enableGameAudio();chooseCourse(id);
          Mutators.force(['chain']);showLayer('title',false);startRun();
        });
        list.append(b);
      }
    }
    const skill=key==='skill';
    const special=$('special-play');
    special.hidden=skill||key==='chain';
    // Build the selected briefing on demand, without duplicating the Daily Shift on Home.
    special.innerHTML=key==='drill'?Drill.previewHTML():key==='iron'?Iron.cardHTML():'';
    if(key==='drill')$('drillbtn').onclick=()=>play('safety',startDrill);
    if(key==='iron' && $('ironbtn'))$('ironbtn').onclick=()=>{if(Iron.unlocked())play('safety',startIron)};
    $('skill-choice').hidden=!skill;
    if(skill){
      const from=Home.course.id;
      const eligible=Object.keys(COURSES).filter(id=>TrialSkills.preview(id,true));
      const choice=eligible.includes(from)?from:eligible[0];
      const pane=$('skill-choice');
      pane.querySelector('.ts-strip')?.remove();pane.querySelector('.brief-course')?.remove();
      const label=document.createElement('label');
      label.className='brief-course';label.textContent='Course';
      const select=document.createElement('select');
      for(const id of eligible)select.add(new Option(COURSES[id].name,id));
      label.append(select);pane.prepend(label);select.value=choice;
      const update=()=>{
        pane.querySelector('.ts-strip')?.remove();
        label.insertAdjacentHTML('afterend',TrialSkills.preview(select.value,true));
      };
      select.onchange=update;update();
      $('ts-open').hidden=true;
      const launch=document.createElement('button');
      launch.id='skill-start';launch.className='btn';launch.textContent='Start skill run';
      launch.onclick=()=>play('safety',()=>{
        chooseCourse(select.value);$('ts-open').click();
      });
      pane.querySelector('#skill-start')?.remove();pane.append(launch);
    }
    details.showModal();details.scrollTop=0;
    (details.querySelector('#chain-menu:not([hidden]) button,#special-play:not([hidden]) section:not([hidden]) :is(#dailybtn,#drillbtn,#ironbtn),#skill-choice:not([hidden]) #skill-start')||details.querySelector('[data-back]')).focus({preventScroll:true});
  }
  details.querySelector('[data-back]').onclick=()=>details.close();
  details.addEventListener('close',()=>{
    if(trigger?.getClientRects().length)trigger.focus({preventScroll:true});
    if($('skill-choice').querySelector('.brief-course')){
      $('skill-choice').querySelector('.brief-course').remove();
      $('skill-start')?.remove();
      if(G.state==='title')TrialSkills.pick();
    }
  });
  details.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.code.startsWith('Arrow')&&!e.target.matches('select,input')){
      e.preventDefault();UI.move((e.code==='ArrowRight')-(e.code==='ArrowLeft'),(e.code==='ArrowDown')-(e.code==='ArrowUp'));
    }
  });
  function pad(controller,pressed,just){
    UI.pad(controller,pressed,just);
    if(just(1))details.close();else if(just(0)||just(9))UI.press();
  }
  // Keep each destination's own launch handler. Grouping and order are independent of the active tab.
  const groups=[
    ['Stunts & tours','#ffcd48','M2 5h4v14H2zM6 6l6-2 10 2v10l-10-2-6 2zm1 1v4l5-2V5zm5 2v4l5 1v-4zm5 1 4 1V7l-4-1z',[
      ['companybtn','Stunt Company','Run a studio',()=>Studio.open()],
      ['mode-drive','Overdrive','Draft perks',b=>Circuit.overdriveMenu(b)],
      ['circuitbtn','Crash Circuit','Three Takes & tours'],
      ['mode-book','Stunt Book','Practice tricks',b=>StuntSchool.open(b)]]],
    ['Rescue','#76e6ce','M9 2h6v7h7v6h-7v7H9v-7H2V9h7Z',[
      ['crashrescuebtn','Crash & Rescue','Save your rider',()=>DoubleTake.open()],
      ['dispatchbtn','Dispatch','Emergency calls'],
      ['carebtn','Critical Condition','5 rescues · 1 life'],
      ['pick-iron','Iron Patient','One health bar',b=>brief('iron',b)]]],
    ['Multiplayer','#ffab90','M8 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8M1 21v-2a7 7 0 0 1 14 0v2ZM15 4a4 4 0 1 1 0 7 6 6 0 0 0 0-7m1 9a7 7 0 0 1 7 7v1h-6a10 10 0 0 0-3-8Z',[
      ['multiplayerbtn','Party Play','2–8 players',()=>Party.open()],
      ['partybtn','Lane Party','Bowling · 2–4'],
      ['mode-ghost','Ghost Battle','Race by link',()=>Party.ghost()]]],
    ['Challenges','#8acaff','M6 2h3v3h6V2h3v3h4v17H2V5h4zm-2 8v10h16V10zm3 2h4v3H7zm6 0h4v3h-4z',[
      ['pick-chain','Chain Reaction','6 demolition runs',b=>brief('chain',b)],
      ['pick-day','Daily Shift','Crash for points',b=>brief('day',b)],
      ['pick-drill','Daily Drill','Land safely',b=>brief('drill',b)],
      ['pick-skill','Skill Run','Earn badges',b=>brief('skill',b)]]]
  ];
  const grid=document.createElement('div');grid.className='bill';
  for(const [label,tint,path,rows] of groups){
    const group=document.createElement('section');
    group.setAttribute('aria-label',label);group.style.setProperty('--mark',tint);
    group.innerHTML=`<h2><svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd"><path d="${path}"/></svg>${label}</h2>`;
    for(const [id,name,desc,go] of rows){
      const b=$(id)||document.createElement('button');
      b.type='button';b.id=id;b.hidden=false;
      b.className='listing';
      b.innerHTML=`<strong>${name}</strong><small>${desc}</small>`;
      if(go)b.onclick=()=>go(b);
      if(id!=='partybtn')b.setAttribute('aria-haspopup','dialog');
      group.append(b);
    }
    grid.append(group);
  }
  const foot=document.createElement('div');foot.className='bill-foot';
  const tv=document.createElement('button');tv.id='mode-tv';tv.type='button';
  tv.innerHTML='<i aria-hidden="true">▶</i> FF TV';tv.onclick=()=>BadTV.open();
  $('hh-open').textContent='Hall of Shame';
  foot.append(back,$('hh-open'),tv);
  drawer.replaceChildren(grid,foot);
  drawer.addEventListener('click',e=>e.target.closest('button')?.focus({preventScroll:true}),true);
  function enter(){
    $('mode-drive').querySelector('small').textContent=Overdrive.hasSave()?'Resume tour':'Draft perks';
    $('pick-iron').querySelector('small').textContent=Iron.unlocked()?'One health bar':'Locked';
    $('pick-iron').classList.toggle('locked',!Iron.unlocked());
    drawer.scrollTop=0;refocus();
  }
  function refocus(){$('companybtn').focus({preventScroll:true})}
  const css=document.createElement('style');
  css.textContent=`
  #title .premiere{position:relative;isolation:isolate;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:4px;padding:9px 4px;color:var(--ink);background:linear-gradient(126deg,var(--back),#0c1930 145%);border:1px solid color-mix(in srgb,var(--ink),transparent 35%);border-radius:9px;text-align:center;overflow:hidden;min-width:0}
  #title .premiere:before{content:'';position:absolute;inset:0;z-index:-1;background:repeating-linear-gradient(125deg,#ffffff10 0 5px,transparent 5px 13px);mask-image:linear-gradient(90deg,black,transparent 75%)}
  #title .premiere:hover{filter:brightness(1.23);border-color:white}
  #title .premiere b{font:400 clamp(13px,1.25vw,17px)/1.14 Bungee,sans-serif;display:block;letter-spacing:-.025em;text-shadow:0 2px #1117}
  #title .premiere small{display:block;margin-top:4px;font:600 12px/1.24 Inter,sans-serif;color:#fff}
  #title .premiere svg{width:52px;max-height:48px;filter:drop-shadow(1px 3px 0 #14172d70)}
  #title .premiere.featured{display:none!important;min-width:0;width:39%;margin:0 4px 0 0;flex:none;aspect-ratio:2.58;flex-direction:row;text-align:left;padding:3% 2%;transform:skewX(-6deg)}
  #title .premiere.featured svg{width:31%;flex:none}
  #title #tonight-pill{display:none!important}
  @media(max-width:710px),(max-height:559px){
    #title .premiere.featured small{display:none}
    #title .premiere.featured b{font-size:clamp(10px,3vw,14px)}
  }
  #title #mode-picker{background:#0b162ae8;border-radius:5px 5px 0 0}
  #title #mode-picker #more-modes svg{color:#ffda70}
  #title #mode-picker #more-modes{color:#edf3ff;display:inline-flex;align-items:center;justify-content:center;gap:7px}
  #title #mode-picker #more-modes:after{display:none}
  #title[data-drawer=mode-drawer] #mode-picker button[data-mode][aria-pressed=true]{color:#d4def0;border-color:transparent}
  #title #mode-picker #more-modes[aria-expanded=true]{color:#ffda70;border-color:#ffda70}
  #title[data-drawer=mode-drawer] :is(.menu-actions,#career-board,#rider-change,#tv-venue,#tonight-pill,.tv-head #overdrivebtn,.tv-head .featured){display:none!important}
  #title[data-drawer=mode-drawer] .inner{width:min(100%,clamp(665px,59vw,860px))}
  #title[data-drawer=mode-drawer] .menu-content{display:flex;flex-direction:column;overflow:hidden;min-height:0}
  #title[data-drawer=mode-drawer] .inner .tv-head{display:flex;flex:none;margin:0 0 3px}
  #title[data-drawer=mode-drawer] .inner .tv-head h1{font-size:clamp(29px,5.3vh,46px)}
  #title[data-drawer=mode-drawer] #mode-picker{flex:none;margin:0}
  #title #mode-drawer{margin:0;padding:0 18px;min-height:0;overflow:auto;overscroll-behavior:contain;border:0;border-radius:0 0 6px 6px;background:#091426f5;scrollbar-width:thin;scrollbar-color:#94aaca #0b182a}
  #mode-drawer .bill{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:24px}
  #mode-drawer .bill h2{font:400 15px/1.15 Bungee,system-ui;color:var(--mark);display:flex;align-items:center;gap:8px;margin:16px 0 4px}
  #mode-drawer .bill h2 svg{width:19px;height:19px;flex:none}
  #mode-drawer .listing,#mode-drawer .bill-foot button{border:none;border-radius:0;color:#f9fbff;background:none;min-height:44px;display:flex;align-items:center;gap:6px;font:750 15px/1.18 Inter,sans-serif}
  #mode-drawer .listing{width:100%;padding:4px;text-align:left;border-bottom:1px solid #b0cee521;justify-content:space-between}
  #mode-drawer .listing strong{font:inherit}
  #mode-drawer .listing small{font:520 13px/1.25 Inter,sans-serif;color:#b9cbe2;text-align:right}
  #mode-drawer .listing:focus-visible,body.pad-nav #mode-drawer .listing:focus{background:#24354c;box-shadow:inset 3px 0 var(--mark);padding-left:10px}
  @media(hover:hover){#mode-drawer .listing:hover{color:var(--mark)}}
  #mode-drawer .bill-foot{display:flex;align-items:center;gap:16px;padding:6px 0}
  #title #mode-drawer .bill-foot button{margin:0;padding:0 5px;color:#d4e0ef;font-size:14px;white-space:nowrap}
  #title #mode-drawer .bill-foot button:first-child{margin-right:auto}
  #title #mode-drawer .bill-foot button:hover,#mode-drawer .bill-foot i{color:#ffd557}
  #title[data-screen=arcade] #startbtn,#title[data-screen=career] #startbtn{color:#131828;text-shadow:none}
  #title #startbtn:after{content:none}
  #mode-brief{color:#f5faff;width:min(495px,94vw);padding:18px;max-height:88dvh;background:#0c1829;border:1px solid #456080;border-radius:9px;font:500 15px/1.45 Inter,sans-serif}
  #mode-brief::backdrop{background:#030a15bb}
  #mode-brief header,#mode-brief .brief-course{display:flex;align-items:center;justify-content:space-between;gap:10px}
  #mode-brief h2{font:400 21px/1.1 Bungee,system-ui;color:#ffda70;margin:0}
  #mode-brief :is([data-back],select){padding:5px 12px;min-height:44px;background:#182942;color:#fff;border:1px solid #536a89;border-radius:5px;font:700 14px Inter,sans-serif;max-width:75%}
  #mode-brief #skill-choice{display:block}
  #mode-drawer #pick-chain strong{color:#ffda70}
  #chain-menu p{margin:10px 0 15px;color:#d2dfec;font-size:14px}
  #chain-menu>div{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
  #chain-menu button{padding:11px 10px;text-align:left;background:#182b44;color:#fff;border:1px solid #354d67;border-top:4px solid var(--mark);border-radius:5px;cursor:pointer}
  #chain-menu strong{display:block;font:400 16px/1.18 Bungee,system-ui;color:var(--mark)}
  #chain-menu small{display:block;margin-top:5px;font:600 12px/1.25 Inter,system-ui}
  #chain-menu button:is(:focus-visible,:hover){background:#264566;outline:2px solid var(--mark)}
  @media(max-width:400px){#chain-menu strong{font-size:14px}#chain-menu button{padding:10px 6px}}
  #mode-brief [hidden]{display:none!important}
  #mode-brief .ts-strip{font-size:14px}
  #mode-brief .daily-shift,#mode-brief .iron-card{margin-top:12px;padding:0;background:none;box-shadow:none;border:none}
  #mode-brief .daily-row{flex-wrap:wrap}
  #mode-brief .daily-row .daily-main{flex:1 1 100%}
  #mode-brief .daily-row .daily-main :is(strong,small){overflow:visible;white-space:normal;font-size:15px}
  #mode-brief .daily-row .daily-dots{margin-right:auto}
  #mode-brief .daily-row .daily-toggle{width:44px}
  #mode-brief :is(#dailybtn,#drillbtn,#ironbtn,#skill-start){color:#10172a;background:#ffcf4c;border:none;box-shadow:none;text-shadow:none;padding:10px 18px;min-height:44px;border-radius:5px;font:800 14px Inter,sans-serif}
  #mode-brief .daily-shift.drill,#mode-brief .iron-row{display:grid;grid-template-columns:1fr;gap:10px}
  #mode-brief :is(.drill,.iron-card) :is(small,p){font-size:13px}
  #mode-brief h3{font:800 16px/1.3 Inter,sans-serif;color:#ffd369}
  #mode-brief #skill-start{width:100%}
  #mode-brief .daily-main strong{overflow-wrap:anywhere}
  #mode-brief #special-play .daily-compact .daily-dots{margin-left:4px}
  #mode-brief #special-play #dailybtn{min-width:40%}
  #mode-brief .daily-row button{min-height:44px}
  #mode-brief .btn{font-size:14px;margin-top:8px}
  #title #venue-jump{float:right;color:#ffdb74;background:#302b39;border:1px solid #997546;border-radius:7px;min-height:40px;padding:0 10px;font:750 13px Inter,sans-serif}
  #title[data-screen=safety] #venue-jump{display:none}
  #title #course-picker .course strong{overflow-wrap:anywhere;line-height:1.12}
  #title #venue-drawer #course-picker{gap:6px}
  #title #venue-drawer .course{min-height:68px}
  #tonight-pill{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;margin:2px 0 5px;padding:5px 10px;border-radius:8px;border:1px solid #ffd23f88;background:linear-gradient(95deg,#2a1f3d,#182845);color:#fff;text-align:left;cursor:pointer;font-family:Inter,sans-serif}
  #title:not([data-screen=arcade]) #tonight-pill,#title[data-drawer] #tonight-pill{display:none}
  #tonight-pill:hover{border-color:#ffd23f;background:linear-gradient(95deg,#35274d,#20345a)}
  #tonight-pill em{font-style:normal;font-size:10px;font-weight:900;letter-spacing:.1em;color:#ffd23f;white-space:nowrap}
  #tonight-pill b{font:400 13px/1.1 Bungee,sans-serif;color:#fff;white-space:nowrap}
  #tonight-pill small{font-size:11px;color:#9fe7ff;margin-left:auto;text-align:right}
  @media(max-width:620px){#tonight-pill{flex-wrap:wrap;gap:2px 8px}#tonight-pill small{margin-left:0;text-align:left}}
  @media(max-height:620px){#tonight-pill{display:none}}
  @media(max-width:760px),(max-height:520px){
    #title[data-drawer=mode-drawer] .inner{width:100%}
    #title #mode-drawer{padding:0 11px}
    #mode-drawer .bill{column-gap:14px}
    #mode-drawer .bill h2{font-size:clamp(12px,3.35vw,14px);gap:5px;margin:11px 0 3px}
    #mode-drawer .bill h2 svg{width:15px;height:15px}
    #mode-drawer .listing{display:flex;flex-direction:column;align-items:start;justify-content:center;gap:2px;font-size:clamp(13px,3.6vw,15px);padding:4px 0;min-height:48px}
    #mode-drawer .listing small{text-align:left;font-size:12px}
    #title #mode-drawer .bill-foot{gap:5px;padding:3px 0}
    #title #mode-drawer .bill-foot button{font-size:13px;padding:0 3px}
    #title #mode-picker #more-modes{gap:4px}
    #title #mode-picker #more-modes svg{width:12px}
    #title #venue-drawer #course-picker .course strong{font-size:11px;line-height:1.16}
    #mode-brief{padding:12px}
  }
  @media(max-height:615px){
    #title[data-drawer=mode-drawer] .inner .tv-head{display:none}
    #mode-drawer .listing{min-height:44px}
  }
  @media(max-width:355px){
    #title #mode-drawer{padding:0 7px}
    #mode-drawer .bill{column-gap:9px}
    #mode-drawer .bill h2 svg{display:none}
  }
  @media(max-height:490px) and (min-width:521px){
    #title:not([data-drawer=mode-drawer]){padding:6px 12px max(8px,env(safe-area-inset-bottom))}
    #title .inner .menu-content .tv-head{display:none}
    #title:not([data-drawer=mode-drawer]) #mode-picker{width:calc(100% - 96px);margin:0 0 8px}
    #title #venue-ticket{--picture:37%;margin:0 0 6px}
    #title #venue-change{grid-template-columns:var(--picture) 1fr}
    #title #ticket-scene{height:auto;min-height:78px}
    #title #prev-track,#title #next-track{top:50%;height:44px}
    #title .ticket-text{padding:8px 12px}
    #title #track-name{font-size:16px;margin:4px 0}
    #title #venue-change #course-detail{font-size:12px}
    #title #venue-change .ticket-id{font-size:10px}
    #title .venue-line{margin-top:0}
    #title #mode-drawer .bill .locked small{display:block;color:#ffda70;font-size:11px}
    #title #mode-drawer .bill .locked{gap:1px}
    #title[data-drawer=mode-drawer]{padding:5px 10px}
    #title[data-drawer=mode-drawer] #mode-picker{width:calc(100% - 92px);margin-right:92px}
    #mode-drawer .bill{grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
    #mode-drawer .bill h2 svg,#mode-drawer .listing small{display:none}
    #mode-drawer .bill h2{font-size:12px}
    #mode-drawer .listing{font-size:13px}
  }
  `;
  document.head.append(css);

  // The new venues are below the fold on most phones. Jump without changing
  // the course, so backing out never replaces the current setup.
  const jump=document.createElement('button');
  jump.type='button';jump.id='venue-jump';jump.textContent='Newest ↓';
  $('after-hours').before(jump);
  jump.onclick=()=>{
    Home.filterCourses(false);
    const first=$('course-picker').querySelector('[data-course="scrapyard"]:enabled:not([hidden])');
    if(first){first.focus({preventScroll:true});first.scrollIntoView({block:'start'})}
  };
  return {enter,refocus,previews,play,pad,get visible(){return details.open},get spotlight(){return todaySpotlight()[0]},bonus,appearance};
})();
