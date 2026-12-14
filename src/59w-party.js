import * as Heat from './modules/party.mjs';

const Party=(()=>{
  const modal=document.createElement('dialog'),css=document.createElement('style');
  modal.id='party-night';modal.setAttribute('aria-labelledby','pn-title');
  css.textContent=`
    #party-night{box-sizing:border-box;padding:0;max-height:94dvh;width:min(94vw,620px);max-width:94vw;border:1px solid #466080;background:#0d172b;color:#f6f7fc;border-radius:17px;box-shadow:0 20px 90px #000a;touch-action:pan-y;overscroll-behavior:contain;overflow-y:auto}
    #party-night::backdrop{background:#050a17cb}
    #party-night,#report .pn-board{font:600 15px/1.38 Inter,sans-serif;text-align:left}
    #party-night *,.pn-board *{box-sizing:border-box}
    #party-night header{background:repeating-linear-gradient(115deg,transparent 0 14px,#6fc2ff09 14px 25px),linear-gradient(122deg,#113353,#142039 60%,#1c304e);border-bottom:3px solid #76e3d6;display:flex;align-items:center;justify-content:space-between;padding:15px;gap:8px}
    #party-night h2{font:400 clamp(18px,5vw,27px)/1.12 Bungee;margin:4px 0;letter-spacing:-.02em}
    #party-night small,.pn-board .pn-over{color:#82edd9;font:850 11px/1.3 Inter,sans-serif;text-transform:uppercase;letter-spacing:.11em}
    #party-night main{padding:14px 16px 17px}
    #party-night :is(button,select,input),#report .pn-extra{background:#1b2c48;color:#f4f8ff;border:1px solid #536887;font:800 14px/1.25 Inter,sans-serif;padding:10px 13px;min-height:42px;border-radius:8px;cursor:pointer}
    #party-night :is(button,select):hover{background:#2f4869}
    #party-night :is(button,input,select):focus-visible,#report .pn-extra:focus-visible{outline:3px solid #fff;outline-offset:1px}
    #party-night .pn-play,#party-night button[aria-pressed=true]{background:#ffda56;color:#101a2c;border-color:#efbe28}
    #party-night .pn-left{min-width:0}
    #party-night .pn-play{display:block;width:100%;font:400 16px/1.3 Bungee;margin-top:14px}
    #party-night .pn-row{display:flex;align-items:center;justify-content:space-between;gap:7px}
    #party-night button:disabled{opacity:.45;cursor:default}
    #party-night .pn-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}
    #party-night .pn-mode{display:grid;gap:5px;text-align:left;align-content:start;overflow-wrap:anywhere;padding:13px;background:linear-gradient(155deg,#213456,#172742)}
    #party-night .pn-mode:hover{border-color:#9fefe2}
    #party-night .pn-mode span{font-weight:550;font-size:13px;color:#cdddef;line-height:1.3}
    #party-night .pn-mode b{font:400 clamp(14px,3.7vw,18px)/1.25 Bungee;color:#fff}
    #party-night .pn-mode:last-child{grid-column:1/-1;background:linear-gradient(105deg,#183a46,#14273b)}
    #party-night .pn-mode:last-child b{color:#8bf2e3}
    #party-night p,.pn-board p{font-size:14px;margin:10px 0}
    #party-night .pn-notice{background:#182943;border-radius:8px;padding:12px;border-left:4px solid #ffdd54;margin:10px 0}
    #party-night .pn-banner{display:block;font:400 clamp(20px,5vw,30px)/1.3 Bungee;color:#ffda56;margin:4px 0 7px}
    #party-night input{width:100%;font-size:16px;font-weight:500;padding:9px}
    #party-night select{max-width:100%;width:100%;background:#193650}
    #party-night .pn-slot{margin-top:8px;display:grid;grid-template-columns:1fr 1fr;align-items:center;gap:10px}
    #party-night .pn-ticket{display:block;color:#ccdaea;margin:12px 0 0}
    #party-night .pn-ticket input{margin-top:5px}
    #party-night .pn-seat{font:400 21px/1 Bungee;color:#92ffed;min-width:24px;text-align:center}
    #party-night .pn-grid .pn-mode i{font:800 11px/1 Inter;color:#ffda56;text-transform:uppercase;letter-spacing:.08em}
    #party-night .pn-status{color:#ffdb62;display:block;padding:6px 0;font-size:14px}
    #party-night .pn-status:empty{display:none}
    #report .pn-board{width:min(96vw,650px);max-width:100%;padding:0;transform:none;background:none;border-radius:16px}
    #report .pn-board .paper{background:#102039;color:#f5f7ff;padding:clamp(13px,3vw,24px);border:1px solid #506481;border-radius:15px}
    #report .pn-board .paper::before,#report .pn-board .paper::after{display:none}
    #report .pn-board h2{color:#ffda58;line-height:1.2;font:400 clamp(19px,5vw,30px)/1.25 Bungee;margin:8px 0}
    #report .pn-board .totals{background:#102039;position:static;border:0;padding:0;margin:12px 0 0;gap:10px}
    #report .pn-board .report-actions{display:flex;flex-wrap:wrap;gap:8px;width:100%}
    #report .pn-board .report-actions button{font-size:13px;padding:8px 10px;min-height:42px}
    #report .pn-board .banter-note{color:#e9f3ff;background:#203754;border-color:#80eed2}
    #report .pn-board .banter-note strong{color:#80eed2}
    #report .pn-board .board-row{display:grid;grid-template-columns:minmax(55px,1fr) minmax(65px,1fr) minmax(70px,1fr);gap:6px;padding:7px 10px;border-bottom:1px solid #2d4762;text-align:right;align-items:center;font-variant-numeric:tabular-nums}
    #report .pn-board .board-row>*:first-child{text-align:left}
    #report .pn-board .board-row.pn-leader{color:#a3ffef;background:#16414a}
    #report .pn-board .board-row small{color:#a8beda;font-size:11px;font-weight:800;text-transform:uppercase}
    #report .pn-board .board-row.pn-out{opacity:.65}
    @media(max-width:450px){#party-night main,#party-night header{padding:11px}#party-night .pn-grid{gap:6px}#party-night .pn-mode{padding:10px}#party-night .pn-mode span{font-size:12px}#party-night .pn-mode b{font-size:13px}#party-night .pn-mode i{letter-spacing:0}#party-night .pn-slot{font-size:13px}#party-night .pn-slot select{font-size:13px;padding:7px}}
  `;
  document.head.append(css);document.body.append(modal);
  const modes={
    horse:['H.O.R.S.E.','Copy a stunt or collect a letter. Last rider standing wins.','Trick battle'],
    auction:['Crash Auction','Outbid your friends, then back it up with a crash.','Take a risk'],
    sabotage:['Sabotage','Place obstacles for the next player. Highest score wins.','Pass and play'],
    cup:['House Cup','Three shuffled rounds. Different events and venues.','Tournament'],
    ghost:['Ghost Battle','Send a run to a friend. Chase their trail and beat their score.','By link · Solo']
  };
  const freestyle={
    wheelie:['Wheelie','Hold ↓ during the approach.'],drift:['Powerslide','Hold Load and steer.'],
    vault:['Vault','Raise the wheels with ↓, then bail.'],split:['Split Kick','Load, then bail sideways on orange.'],
    grab:['Grab','After a Vault, hold Pose and ↓.'],cork:['Corkscrew','Release a Grab and flip with Flail and ↑.'],
    slide:['Floor Burn','Hold Flail through a roll after impact.']
  };
  const host='https://fracture-fest.markjrogers92.chatgpt.site/';
  const pickOne=list=>list[Math.floor(Math.random()*list.length)];
  const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const name=id=>'Player '+(id+1);
  const short=id=>'P'+(id+1);
  const btn=(id,text,c='')=>`<button type="button" id="pn-${id}" class="${c}">${text}</button>`;
  const action=(id,fn)=>{const b=$('pn-'+id);if(b)b.onclick=fn};
  let count=2,match=null,back=null,opener=null,trail=null,beacon=null;
  const here=()=>match.round;
  const who=()=>here().order[here().turn];
  const isCup=()=>match.mode==='cup';
  const isHorse=()=>match.mode==='horse';
  const header=()=>modes[match.mode][0]+' · '+(isHorse()?'Round '+match.roundNo:isCup()?'Heat '+match.roundNo+'/3':COURSES[here().course].name);
  const codes=()=>Object.keys(COURSES);
  function dismiss(){modal.close();back=null}
  function screen(over,title,body,goBack){
    back=goBack;
    modal.innerHTML=`<header><div class="pn-left"><small>${esc(over)}</small><h2 id="pn-title">${esc(title)}</h2></div>${btn('back',goBack?'Back':'Close')}</header><main>${body}</main>`;
    action('back',cancel);
    if(!modal.open)modal.showModal();
    modal.scrollTop=0;
    (modal.querySelector('main .pn-play,main [data-mode-party]')||$('pn-back')).focus({preventScroll:true});
  }
  function cancel(){
    if(back){back();return}
    dismiss();if(opener?.isConnected)opener.focus({preventScroll:true});
  }
  modal.addEventListener('cancel',e=>{e.preventDefault();cancel()});
  modal.addEventListener('keydown',e=>e.stopPropagation());
  const venues=(ids,current)=>`<label class="pn-ticket">Course<select id="pn-course">${ids.map(k=>`<option value="${k}" ${k===current?'selected':''}>${COURSES[k].name}</option>`).join('')}</select></label>`;
  function open(){
    if(G.state!=='title'||match)return;
    if(!modal.open)opener=document.activeElement;
    screen('Local or by link','Party Play',`<div class="pn-row"><b>Local players</b>${btn('less','−')}<span class="pn-seat" id="pn-count" aria-live="polite">${count}</span>${btn('more','+')}</div>
    <div class="pn-grid">${Object.entries(modes).map(([id,[label,desc,tag]])=>`<button class="pn-mode" data-mode-party="${id}"><i>${tag}</i><b>${label}</b><span>${desc}</span></button>`).join('')}</div>`);
    const seats=delta=>{
      count=clamp(count+delta,2,8);$('pn-count').textContent=count;
      $('pn-less').disabled=count===2;$('pn-more').disabled=count===8;
    };
    seats(0);action('less',()=>seats(-1));action('more',()=>seats(1));
    $('pn-less').setAttribute('aria-label','Remove player');$('pn-more').setAttribute('aria-label','Add player');
    for(const b of modal.querySelectorAll('[data-mode-party]'))b.onclick=()=>brief(b.dataset.modeParty);
  }
  const setup={
    horse:'Take turns setting a move. Match it on the same course or take a letter. Five letters puts you out. If the leader misses every stunt, chase 80% of their score instead. After ten rounds, fewest letters wins.',
    auction:'Each player makes one private bid, in points. Everyone rides once. The highest bid actually reached wins. A missed bid scores zero. Equal winning bids tie.',
    sabotage:'The player before you plants two traps. You get one shot to score as much as possible. Try bouncing off a mattress or smashing a cart row. The highest score wins.',
    cup:'Play a stunt battle, an auction and a sabotage race in random order. Win up to three points per heat. The scoreboard tracks your total.',
    ghost:'Record one launch on the selected course. Share your score and up to 20 seconds of your actual flight path. Friendly races stay unranked. Only someone with the link can see the run.'
  };
  function brief(mode,direct=false){
    const ghost=mode==='ghost';
    screen(ghost?'By link':count+' players',modes[mode][0],
      `<p>${setup[mode]}</p>${mode==='cup'?'':venues(mode==='sabotage'?Object.keys(Dressing.SLOTS):codes(),Home.course.id)}
      ${btn('play',ghost?'Record a run':'Start match','pn-play')}
      ${ghost?'<label class="pn-ticket">Have a challenge?<input id="pn-paste" type="url" maxlength="1500" placeholder="Paste a Ghost Battle link"></label>'+btn('check','Load link')+'<span role="status" class="pn-status" id="pn-error"></span>':''}`,direct?null:open);
    action('play',()=>start(mode,$('pn-course')?.value));
    action('check',()=>{
      const raw=$('pn-paste').value.trim();const race=Heat.decodeRace(raw.slice(raw.indexOf('#')),codes());
      if(race)offer(race);else $('pn-error').textContent='That link is incomplete. Ask for the full Ghost Battle link.';
    });
  }


  function start(mode,course,race=null){
    if(match||G.state!=='title')return;
    enableGameAudio();Home.close();chooseMode('arcade');
    const events=mode==='cup'?['horse','auction','sabotage']:[mode];
    if(mode==='cup')for(let n=2;n>0;n--){
      const j=Math.floor(Math.random()*(n+1));
      [events[n],events[j]]=[events[j],events[n]];
    }
    match={mode,course,race,events,roundNo:0,history:[],round:null,done:false,phase:'setup',
      oldCourse:activeCourse.id,oldRide:Vehicles.current.id,players:Array.from({length:mode==='ghost'?1:count},(_,i)=>({i,letters:0,points:0}))};
    newHeat();
  }
  function newHeat(){
    const m=match;
    const type=isCup()?m.events[m.roundNo]:m.mode;
    const choices=(type==='sabotage'?Object.keys(Dressing.SLOTS):codes()).filter(id=>!m.history.includes(id));
    const course=isCup()?pickOne(choices):m.course;
    m.history.push(course);
    const prev=m.round;
    const startIndex=isHorse()&&prev?(prev.order[0]+1)%m.players.length:m.roundNo%m.players.length;
    const order=Heat.order(m.players,startIndex,isHorse());
    m.round={type,course,order,turn:0,rows:[],target:null,bids:[]};
    m.roundNo++;
    if(type==='auction')bidTurn();
    else if(type==='ghost')play();
    else prepare();
  }
  function abort(){
    dismiss();openCoursePicker(true);
  }
  function bidTurn(){
    const round=here(),id=round.order[round.bids.length];
    screen(header(),'Pass to '+name(id),`<div class="pn-notice">${COURSES[round.course].name} · Bid ${round.bids.length+1} of ${round.order.length}</div>
    <p>Keep this screen to yourself. Highest bid reached wins. If you fall short, your bid is worth zero.</p>
    ${btn('private','Place private bid','pn-play')}`,abort);
    $('pn-back').textContent='Quit';
    action('private',()=>{
      let bid=10000;
      screen('Crash Auction · '+name(id),COURSES[round.course].name,
        `<div class="pn-row">${btn('minus','−')}<span class="pn-banner" id="pn-bid" aria-live="polite">10,000</span>${btn('plus','+')}</div>
         <p>Bid your own score. Each tap adjusts the target by 1,000 points. A perfect bail and a solid landing can rack up several thousand.</p>
         ${btn('lock','Lock bid','pn-play')}`,bidTurn);
      const tick=d=>{
        bid=clamp(bid+d,1000,100000);
        $('pn-bid').textContent=fmt(bid);
        $('pn-minus').disabled=bid===1000;$('pn-plus').disabled=bid===100000;
      };
      $('pn-minus').setAttribute('aria-label','Lower bid');$('pn-plus').setAttribute('aria-label','Raise bid');
      action('minus',()=>tick(-1000));action('plus',()=>tick(1000));
      action('lock',()=>{
        round.bids.push(bid);
        round.bids.length===round.order.length?prepare():bidTurn();
      });
    });
  }
  function cue([kind,id]){
    return kind==='style'?Style.entries[id]:kind==='free'?freestyle[id]:
      kind==='huck'?['Perfect bail','Bail when the strip turns orange.']:
      ['Reach '+fmt(id),'Match 80% of the leader’s score.'];
  }
  function task(){
    const r=here();
    if(r.type==='horse')return r.target?cue(r.target):
      ['Set a trick','Hold ↓ as you roll, then bail on orange. Others must copy your last Freestyle move. If you miss, we’ll use Style, a perfect bail or 80% of your score.'];
    if(r.type==='auction')return ['Reach '+fmt(r.bids[r.turn]),'Highest successful bid wins. Miss your target and your bid scores zero.'];
    if(r.type==='sabotage')return ['Outscore the room','Ride through the traps or steer past them. Every point counts.'];
    return match.race?['Beat '+fmt(match.race.score),'Chase the mint trail.']:['Set the pace','Send your path to a friend.'];
  }
  function prepare(){
    const r=here();
    if(r.type==='sabotage'){
      const slots=Dressing.SLOTS[r.course],rival=r.order[(r.turn+r.order.length-1)%r.order.length];
      screen(header(),name(rival)+' sets the traps',
        `<p>${COURSES[r.course].name} · Pick two obstacles for ${name(who())}.</p>
        ${slots.map((s,i)=>`<label class="pn-slot">${s.name}<select id="pn-trap-${i}">${Dressing.PROPS.map((p,k)=>`<option value="${p}" ${i===k?'selected':''}>${p==='none'?'Clear':Dressing.name(p)}</option>`).join('')}</select></label>`).join('')}
        <span id="pn-error" class="pn-status" role="status"></span>${btn('set','Lock traps','pn-play')}`,abort);
      $('pn-back').textContent='Quit';
      action('set',()=>{
        const layout=Object.fromEntries(slots.map((s,i)=>[s.id,$('pn-trap-'+i).value]));
        if(Object.values(layout).filter(v=>v!=='none').length!==2){$('pn-error').textContent='Leave one slot clear and fill the other two.';return}
        r.layout=layout;handoff();
      });
    }else handoff();
  }
  function handoff(){
    const r=here(),[title,desc]=task();
    const cupHelp=r.type==='horse'?'Match the move for 3 points. The leader gets 3 if anyone misses.':'Three points for first, two for second, one for third. Zero scores get nothing.';
    const bids=r.type==='auction'?`<p>${r.order.map((id,i)=>short(id)+' · '+fmt(r.bids[i])).join(' / ')}</p>`:'';
    const rule=isCup()?'<p>'+cupHelp+'</p>':'';
    screen(header(),name(who())+' · '+modes[r.type][0],
      `<p>${COURSES[r.course].name} · Turn ${r.turn+1} of ${r.order.length}</p>
      <div class="pn-notice"><b class="pn-banner">${esc(title)}</b>${esc(desc)}</div>${bids}${rule}
      ${btn('go','Ready to ride','pn-play')}`,abort);
    $('pn-back').textContent='Quit';
    action('go',play);
  }
  function play(){
    const m=match,r=here();
    dismiss();Banter.stop();showLayer('title',false);
    Mutators.force([]);
    chooseRide(COURSES[r.course].ride||'cart',false);
    chooseCourse(r.course,true,false);
    const slots=Dressing.SLOTS[r.course];
    Dressing.fixSet(slots?{id:r.course,layout:r.layout||Object.fromEntries(slots.map(s=>[s.id,'none']))}:null);
    m.phase='ready';m.path=[];m.start=null;
    startRun();
    $('scorelbl').textContent=(r.type==='ghost'?'GHOST':short(who()))+' · '+task()[0].toUpperCase();
    Ghost.hide();$('ghostline').hidden=true;
    if(m.race)trace(m.race.points);
  }
  function guard(){
    if(match.phase==='ready'){match.phase='driving';return false}
    if(match.phase==='report'&&!modal.open&&!Replay.active){
      const m=match;
      m.phase='next';
      if(m.done){
        const {mode,course,race}=m;
        openCoursePicker(false);
        start(mode,course,race);
      }else if(here().turn===here().order.length)newHeat();
      else prepare();
    }
    return true;
  }
  function finish(score){
    if(match.phase!=='driving')return;
    const m=match,r=here(),id=who();
    m.phase='report';
    score=Math.round(score);
    clearTrail();
    const row={id,score,value:score,success:true};
    let news='';
    if(r.type==='horse'){
      if(!r.target){
        r.target=Heat.challenge(RUN,score);
        news='Set the target · '+cue(r.target)[0];
      }else{
        row.success=Heat.matches(RUN,score,r.target);
        if(isHorse()&&!row.success)m.players[id].letters++;
        news=(row.success?'Matched':'Missed')+' · '+cue(r.target)[0];
      }
    }else if(r.type==='auction'){
      const bid=r.bids[r.turn];
      row.value=Heat.auctionPayout(score,bid)*1000;
      news=(row.value?'Cleared':'Missed')+' a '+fmt(bid)+' bid';
    }else if(r.type==='ghost'){
      news=m.race?'Target '+fmt(m.race.score)+' · '+(score>m.race.score?'Won by ':score===m.race.score?'Tie · ':'Short by ')+fmt(Math.abs(score-m.race.score)):'Send your score and flight path to a friend.';
    }else news='Sabotage · '+fmt(score)+' points';
    r.rows.push(row);r.turn++;
    if(r.turn===r.order.length){
      const payout=Heat.settleHeat(r.rows,r.type);
      r.rows.forEach((row,i)=>{row.payout=payout[i];m.players[row.id].points+=row.payout});
      m.done=isCup()?m.roundNo===3:isHorse()?m.roundNo>=10||m.players.filter(p=>p.letters<5).length===1:true;
    }
    if (m.done && r.type !== 'ghost') news += ' · ' + Premiere.appearance('party', 4);
    Replay.finish(score);
    result(row,news);
  }
  function result(row,news){
    const m=match,r=here(),last=m.done,over=r.turn===r.order.length,ghost=r.type==='ghost';
    const value=id=>r.rows.find(t=>t.id===id)?.value||0;
    const rank=p=>isHorse()?-p.letters:isCup()?p.points:value(p.i);
    const high=Math.max(...m.players.map(rank));
    const winners=m.players.filter(p=>rank(p)===high);
    const none=r.type==='auction'&&high===0&&!isCup();
    const verdict=none?'All bids missed':winners.length===1?name(winners[0].i)+' wins!':winners.length===m.players.length?'All tied':winners.map(p=>short(p.i)).join(' + ')+' tie';
    const title=ghost?(m.race?(row.score>m.race.score?'Ghost beaten!':row.score===m.race.score?'Dead heat':'Ghost wins'):'Ghost recorded'):last?verdict:name(row.id)+' · '+fmt(row.score);
    const next=last?'Rematch':over?isCup()?'Next heat':'Next round':r.type==='sabotage'?'Set traps':'Pass to '+short(who());
    const board=m.players.map(p=>{
      const t=r.rows.find(x=>x.id===p.i);
      const result=t?fmt(t.score):'–';
      const mark=isHorse()?('HORSE'.slice(0,p.letters)||'Clear'):isCup()?p.points+(over?' (+'+t.payout+')':''):r.type==='auction'?(t?fmt(t.value):'–'):t?'#'+(1+r.rows.filter(o=>o.score>t.score).length):'–';
      return `<div class="board-row ${p.letters===5?'pn-out':!none&&last&&rank(p)===high?'pn-leader':''}"><b>${name(p.i)}</b><span>${result}</span><b>${mark}</b></div>`;
    }).join('');
    const label=isHorse()?'Letters':isCup()?'Cup pts':r.type==='auction'?'Bid won':'Rank';
    const raceCode=ghost&&Heat.encodeRace(r.course,row.score,m.path);
    const rules=isCup()&&over?'<p>Heat complete. Points in brackets were added this heat.</p>':'';
    const context=ghost?`<p class="pn-notice">${fmt(row.score)} points · ${COURSES[r.course].name}</p>`:
      `<div class="board-row"><small>Player</small><small>Run</small><small>${label}</small></div>${board}${rules}`;
    $('report').innerHTML=`<div class="board pn-board"><div class="paper" tabindex="-1">
      <div class="pn-over">${header()}</div><h2>${esc(title)}</h2><p>${esc(news)}</p>${context}
      <div class="totals"><div class="report-actions">
      <button type="button" class="btn" id="againbtn" data-pad-default>${ghost?'Race again':next}</button>
      ${raceCode?btn('send','Share ghost','pn-extra'):''}${Replay.reportButtons()}
      <button type="button" class="pn-extra" id="coursesbtn">${last?'Courses':'End match'}</button>
      </div></div></div></div>`;
    showReportLayer();
    if(raceCode)action('send',()=>share(host+raceCode));
    $('againbtn').focus({preventScroll:true});
  }


  function share(url){
    screen('Friendly race · Link only','Share your ghost',
      `<p>Anyone with this link can chase your trail. It contains the venue, score and a sampled path. No profile or save data is sent.</p>
       <input id="pn-link" aria-label="Ghost link" readonly>${btn('copy','Copy link','pn-play')}<span class="pn-status" role="status" id="pn-copied"></span>`);
    $('pn-link').value=url;
    action('copy',async()=>{
      const node=$('pn-link'),status=$('pn-copied');node.focus();node.select();
      try{await navigator.clipboard.writeText(url);status.textContent='Link copied.'}
      catch{status.textContent='Link selected. Choose Copy on your device.'}
    });
  }
  function invite(hash=location.hash){
    if(G.splash||G.state!=='title'||match||document.querySelector('dialog[open]')||!hash.startsWith('#ffghost='))return;
    const race=Heat.decodeRace(hash,codes());
    if(race)offer(race);
    else screen('Ghost Battle','Broken link','<p>Ask for the full Ghost Battle link. Nothing has been loaded.</p>');
  }
  function offer(race){
    screen('You’ve been challenged','Ghost Battle',`<p>${COURSES[race.course].name}</p>
      <div class="pn-notice"><span class="pn-banner">Beat ${fmt(race.score)}</span>The mint trail shows the other rider’s path. Get a higher score to win. This is an unranked challenge.</div>
      ${btn('race','Race this ghost','pn-play')}`);
    action('race',()=>start('ghost',race.course,race));
  }
  addEventListener('hashchange',()=>invite());
  function clearTrail(){
    for(const o of [trail,beacon])if(o){scene.remove(o);o.geometry.dispose();o.material.dispose()}
    trail=beacon=null;
  }
  function trace(points){
    clearTrail();
    const data=points.map(p=>V3(...p)),color=0x7effe4;
    // A small moving beacon and the recorded polyline stay in world space.
    // Repeated positions at rest are omitted before creating tube tangents.
    const line=data.filter((v,i)=>!i||v.distanceToSquared(data[i-1])>.001);
    if(line.length>=2){
      const geom=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line),Math.max(20,line.length*2),.032,5,false);
      trail=new THREE.Mesh(geom,new THREE.MeshBasicMaterial({color,transparent:true,opacity:.66,depthWrite:false,toneMapped:false}));
      scene.add(trail);
    }
    beacon=new THREE.Mesh(new THREE.IcosahedronGeometry(.28,1),new THREE.MeshBasicMaterial({color,wireframe:true,toneMapped:false}));
    beacon.position.copy(data[0]);scene.add(beacon);
  }
  function update(){
    Ghost.hide();$('ghostline').hidden=true;
    const m=match;
    if(m.mode!=='ghost'||m.phase!=='driving'||!['rolling','ragdoll','settle'].includes(G.state))return;
    m.start??=G.simT;
    const f=Math.max(0,G.simT-m.start)*Heat.paceHz;
    if(m.path.length<Heat.maxSamples&&f>=m.path.length){
      const {x,y,z}=RB.chest.translation();
      while(m.path.length<Heat.maxSamples&&f>=m.path.length)m.path.push([x,y,z]);
    }
    if(beacon&&m.race){
      const pts=m.race.points,i=Math.min(Math.floor(f),pts.length-1),j=Math.min(i+1,pts.length-1);
      const a=pts[i],b=pts[j],t=Math.min(1,f-i);
      beacon.position.set(lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t));
    }
  }
  function leave(){
    if(!match)return;
    const m=match;match=null;clearTrail();dismiss();
    Dressing.fixSet(null);Mutators.force(null);
    chooseRide(m.oldRide,false);chooseCourse(m.oldCourse,true,false);
    Dressing.apply();Ghost.reset();Ghost.hide();
  }
  function pad(pad,pressed,just){UI.pad(pad,pressed,just);if(just(0))UI.press();else if(just(1)||just(9))cancel()}
  return {open,ghost(){if(!match&&G.state==='title'){opener=document.activeElement;brief('ghost',true)}},guard,finish,leave,pad,invite,update,get active(){return !!match},get visible(){return modal.open},get match(){return match}};
})();
