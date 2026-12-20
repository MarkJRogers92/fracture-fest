import * as PressRules from './modules/backlot.mjs';

// The Gazette keeps the ordinary news feed. Collector editions and repeat
// visits live separately so the fourteenth newer headline never evicts them.
const PressClub=(()=>{
  const R=PressRules,KEY='ff-press-v1';
  let session=null,board=null;
  const eligible=()=>!!RUN?.aftertouch && !Circuit.active && !Studio.active && !Party.active &&
    !Hall.challenge && !DoubleTake.dedicated && !Wreck.active && !StuntSchool.current && !LaneParty.active;
  function read(){
    if(session)return session;
    let raw;
    try {raw=localStorage.getItem(KEY)}catch{}
    return R.restore(raw,Object.keys(COURSES));
  }
  function save(d){
    try{localStorage.setItem(KEY,JSON.stringify(d));session=null}
    catch{session=d}
  }
  // One poster per venue, interleaved with escalating notices keyed to the
  // player's history here. Even a repeated attempt gets a different sign.
  const notices={
    plaza:['PUBLIC STEPS','PRIVATE PARTS'],
    'loading-dock':['SHIP TO','ORTHOPEDICS'],
    skatepark:['NO GRINDING','YOUR TEETH'],
    garage:['VALIDATION','AT THE ER'],
    carwash:['CLOSE MOUTH','BEFORE WAX'],
    ramp:['USE THE DOOR','NEXT TIME'],
    mall:['NO CARTS','ESPECIALLY YOU'],
    airport:['REMOVE BELT','KEEP PANTS'],
    bowling:['NO REFUNDS','ON YOUR SHOES'],
    barn:['CLEANUP','AISLES 1–12'],
    trampoline:['CEILING IS','OFF LIMITS'],
    furniture:['SOME ASSEMBLY','STILL IN YOU'],
    splash:['NO DIVING','INTO STAFF'],
    midway:['THIS TALL','TO SURVIVE'],
    putt:['ONE STROKE','PER KNEECAP'],
    royal:['HOUSE WINS','YOUR TEETH'],
    cinema:['PLEASE SILENCE','YOUR SCREAMS'],
    picnic:['BRING YOUR','OWN SPLINT'],
    superstore:['DOORBUSTERS','NOT LITERALLY'],
    court:['PLEASE RISE','IF YOU CAN'],
    cruise:['MAN OVER','BUFFET'],
    wedding:['PLUS ONES','NOT PARAMEDICS'],
    studio:['WRONG','BODY DOUBLE'],
    site:['HARD HAT','SOFT SKULL'],
    village:['EARLY BIRD','LATE BRAKES'],
    scrapyard:['TRADE IN','ANY CONDITION'],
    lodge:['LAST LIFT','WAS YESTERDAY'],
    museum:['DO TRY','THIS AT HOME'],
    funeral:['PLEASE WAIT','YOUR TURN']
  };
  function notice(id,v,d){
    const options=[notices[id]||['PLEASE STOP','COMING BACK'],
      v.claims?['OUR LAWYER','SAYS HELLO']:['STAFF BETS','NOW CLOSED'],
      ['VISIT '+fmt(v.visits+1),'STILL NO PLAN?'],
      v.wins?['YOU WON','WE LOST MONEY']:['NEXT OF KIN','ON SPEED DIAL'],
      d.open?['UNDER REVIEW','BY OUR INSURER']:['WE SAVED','YOUR SHOE'],
      ['YOUR RECORD',fmt(v.peak)+' PTS']];
    return options[Math.max(0,v.visits-1)%options.length];
  }
  // A cutout beside the start, no collider or replay state. One texture and
  // draw call only while aiming. Avoid narrowing the tiny portrait sightline.
  function hide(){if(board)board.visible=false}
  function aim(){
    hide();
    if(!eligible())return;
    const id=activeCourse.id,d=read(),v=R.challenger(d,id);
    RUN.pressMatch={sponsor:d.sponsor};
    if(camera.aspect<1.05||!v.visits)return;
    if(!board){
      const map=makeTex(768,704,()=>{});
      board=new THREE.Mesh(new THREE.PlaneGeometry(1.61,1.48),
        new THREE.MeshBasicMaterial({map,toneMapped:false,alphaTest:.55}));
      board.name='Management notice';board.userData.seeThrough=true;
      scene.add(board);
    }
    const tex=board.material.map,g=tex.image.getContext('2d'),ink='#18202b',cream='#fff8dc',red='#c92930';
    g.clearRect(0,0,768,704);
    const fill=(color,...bounds)=>{g.fillStyle=color;g.fillRect(...bounds)};
    const label=(word,y,size,fg,font='Bungee')=>{
      g.textAlign='center';g.fillStyle=fg;g.font=size+'px '+font+', sans-serif';g.fillText(word,384,y,690);
    };
    for(const x of [86,618]){
      fill(ink,x,470,64,234);fill('#a8adb0',x+8,470,12,220);fill(ink,x-40,676,144,28);
    }
    fill(ink,0,0,768,548);fill(cream,12,12,744,524);fill(red,22,22,724,104);
    label('NOTICE',103,86,cream);
    for(const x of [43,725])for(const y of [46,516]){
      g.fillStyle=ink;g.beginPath();g.arc(x,y,9,0,Math.PI*2);g.fill();
    }
    const [a,b]=notice(id,v,d);
    label(a,249,110,ink);label(b,377,110,ink);
    fill(ink,23,410,722,92);
    const sponsor=R.sponsors[d.sponsor];
    label(sponsor?sponsor.goal.toUpperCase()+'   +'+sponsor.pay:v.name.split(' ')[0]+'   /   '+fmt(v.target)+' PTS',478,65,'#ffdf50');
    tex.needsUpdate=true;
    const p=activeCourse.start;
    board.position.set(p.x+2.34,p.y+.74,p.z+1.20);
    board.rotation.y=Math.PI;
    board.visible=true;
  }

  function finish(points){
    if(!eligible()||!RUN.pressMatch||RUN.pressReceipt)return '';
    const d=read(),choice=d.sponsor;
    // A sponsor changed in another tab only takes effect on the next run.
    d.sponsor=RUN.pressMatch.sponsor;
    const result=RUN.pressReceipt=R.settle(d,activeCourse.id,RUN,points,Date.now());
    d.sponsor=choice;
    save(d);
    const credits=result.rivalPay+result.sponsorPay;
    if(credits)Gear.grant(credits);
    const client=R.sponsors[result.brand];
    return [result.win&&'Beat '+result.name,result.sponsorPay&&client.name,
      credits&&'+'+credits+' Gear credits'].filter(Boolean).join(' · ');
  }
  function breaking(){
    const result=RUN?.pressReceipt;
    if(!result)return '';
    if(result.fresh.length)return 'Gazette · '+result.fresh.length+' new cover'+(result.fresh.length>1?'s':'');
    if(result.closed)return 'Lawsuit dismissed';
    if(result.sponsorPay)return R.sponsors[result.brand].name+' paid '+result.sponsorPay+' credits';
    if(result.win)return 'Beat '+result.name+' · +4 credits';
    return '';
  }
  const css=document.createElement('style');
  css.textContent=`
    #ff-hall .pc-bar{display:flex;gap:7px;align-items:stretch;flex-wrap:wrap;margin:0 0 13px}
    #ff-hall .pc-bar button{padding:8px 12px;flex:1 0 auto;color:#8df1db;background:#14343f;border-color:#337073}
    #ff-hall .pc-bar button[aria-pressed=true],#ff-hall .pc-offers button[aria-pressed=true]{color:#0c2130;background:#85f1d7;border-color:#baf7e7}
    #ff-hall .pc-bar button:hover{border-color:#fff}
    #ff-hall .pc-status{font-size:14px;color:#b9d2eb;line-height:1.46}
    #ff-hall .pc-status b{color:#ffdf78}
    #ff-hall .pc-status .hh-eyebrow{margin:12px 0 7px}
    #ff-hall .pc-cast{display:flex;align-items:center;gap:12px;margin-bottom:14px}
    #ff-hall .pc-cast svg{width:60px;flex:none;border-radius:7px}
    #ff-hall .pc-cast strong{font-size:17px;display:block;color:#ffdc69}
    #ff-hall .pc-cast em{color:#c0d5ee;display:block;font-size:14px}
    #ff-hall :is(.pc-rider,.pc-notice) summary{cursor:pointer;min-height:40px;padding:8px 0}
    #ff-hall :is(.pc-rider,.pc-notice) summary:focus-visible{outline:2px solid #fff;outline-offset:3px}
    #ff-hall .pc-rider{border-bottom:1px solid #37506f;margin-bottom:15px}
    #ff-hall .pc-offers{display:grid;gap:8px;margin-block:9px}
    #ff-hall .pc-offers button{display:grid;grid-template-columns:1fr auto;text-align:left;gap:4px 8px;padding:13px}
    #ff-hall .pc-offers b{font-size:17px}
    #ff-hall .pc-offers small{grid-column:1 / -1;font-size:14px;font-weight:500;line-height:1.4}
    #ff-hall .pc-offers span{align-self:center}
    #ff-hall .pc-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(255px,100%),1fr));gap:12px;margin-top:10px}
    #ff-hall .pc-print{display:flex;flex-direction:column;gap:7px;background:#fff2d5;color:#1a2635;padding:12px;border-bottom:5px solid #cfbb8b}
    #ff-hall .pc-print b{font:900 25px/1 Georgia,serif;letter-spacing:-.035em}
    #ff-hall .pc-print strong{font:900 24px/1.05 Georgia,serif}
    #ff-hall .pc-print small{font:800 12px/1.3 Inter,sans-serif;text-transform:uppercase;border-block:1px solid;padding-block:4px}
    #ff-hall .pc-print footer{margin-top:auto;font:700 13px/1.3 Inter,sans-serif}
    #ff-hall .pc-print figure{margin:0;height:96px;background:radial-gradient(#0e18344a .8px,transparent 1px) 0 0/4px 4px,var(--paper);text-align:center;overflow:hidden}
    #ff-hall .pc-print svg{height:100%}
    #ff-hall .pc-locked{font:500 15px/1.44 Inter,sans-serif;color:#c5d9ee;background:#142541;border:1px dashed #52708d;padding:15px}
    #ff-hall .pc-locked small{display:block;color:#8cf2dd;font-weight:800;text-transform:uppercase;letter-spacing:.07em;margin-bottom:4px}
    #ff-hall .pc-notice{font-size:14px;line-height:1.4;padding:12px 14px;background:#1a2e47;border-left:4px solid #ffcc53;margin:10px 0 16px}
    #ff-hall .pc-notice b{color:#ffdb75}
    #ff-hall .pc-notice p{margin-bottom:0}
    #ff-hall :is(.pc-bar button,.pc-offers button){scroll-margin-top:128px}
    @media(max-width:400px){#ff-hall .pc-bar button{font-size:13px;padding:7px}}
  `;
  document.head.append(css);

  // Spot-color illustrations printed with the original date, venue and score.
  const art={
    secret:'<path d="M17 56Q78-11 143 56Q80 116 17 56ZM79 17V5m-33 21-6-12m73 12 6-12"/><circle cx="80" cy="54" r="23"/><circle cx="80" cy="54" r="10" fill="#182033"/><circle cx="86" cy="49" r="3" stroke="none"/>',
    tour:'<path d="M14 21 55 11 105 27 146 16v62l-41 9-50-16-41 9ZM55 11v60m50-44v60"/><path d="M73 34q0-17 17-17 17 0 17 17 0 10-17 29-17-18-17-29Z" fill="#f6786b"/><circle cx="90" cy="34" r="6"/><path d="M24 62q15-35 30-18 17 14 26 14" fill="none" stroke-dasharray="5 8"/>',
    jackpot:'<circle cx="82" cy="50" r="39"/><path d="M95 32Q72 19 69 37Q68 47 83 49T97 63Q95 80 68 69M82 18v64M17 48l17 2m89-28 16-10m-10 32 18-4"/>',
    flight:'<path d="M11 77h42M3 62h45M28 47h27M125 19 84 34 53 21l-11 4 23 18-17 11 5 8 19-3 2 29 13-6 8-32 36-17q26-19-6-14Z"/><circle cx="112" cy="33" r="4" fill="#182033"/>',
    double:'<g transform="rotate(-18 80 48)"><path d="M18 25h48v28l21 15v10H15Z"/><path d="M29 27v26m12-24v24m12-24v24M17 66h54"/></g><g transform="translate(60 -7) rotate(14 60 45)"><path d="M18 25h48v28l21 15v10H15Z"/><path d="M29 27v26m12-24v24m12-24v24M17 66h54"/></g>',
    dent:'<path d="M13 17h20l13 53h76M38 32h32l12 15 11-21 9 6h34l-12 30H44ZM78 4l5 17m19-4 9-12M62 16 46 5"/><circle cx="57" cy="82" r="7"/><circle cx="112" cy="82" r="7"/>',
    retire:'<path d="M53 13h58v17q0 33-23 34v11h16v12H60V75h16V64Q53 63 53 30ZM52 21H31q0 28 26 28m56-28h20q0 28-26 28"/><path d="M81 24 85 32 95 33 87 40 89 49 81 44 72 49 74 40 67 33 77 32Z" fill="#17263a" stroke-width="2"/>',
    suit:'<path d="M13 78h70v11H13Z"/><g transform="rotate(-27 68 43)"><path d="M34 34h112v13H34Z"/><path d="M30 9h39v64H30ZM26 11h47v10H26Zm0 48h47v11H26Z"/></g><path d="M92 54l14 10m-5-23h16m-34 21 6 14"/>',
    ad:'<path d="M32 41 123 8v73L32 58ZM56 59l9 28H49L40 58ZM13 36h23v27H13ZM136 45h17m-20-19 16-8m-15 46 15 11M52 34v30"/>',
    flip:'<path d="M46 17a46 46 0 0 1 80 25l13-2-18 22-19-20h12a35 35 0 0 0-68-25ZM116 78a46 46 0 0 1-80-25l-13 2 18-22 19 20H48a35 35 0 0 0 68 25Z"/><circle cx="81" cy="48" r="11"/>'
  };
  function cabinet(d){
    const list=R.covers.map(([key,title,goal],i)=>{
      const record=d.archives[key];
      if(!record)return `<div class="pc-locked"><small>Issue ${i+1} · Uncollected</small>${goal}</div>`;
      const paper=['#ffb441','#85d8dc','#fe856f','#b6bdff'][i%4];
      return `<article class="pc-print">
        <b>The Fracture Gazette</b><small>Special ${i+1} · ${new Date(record.t).toLocaleDateString()} · 25¢</small>
        <figure style="--paper:${paper}"><svg viewBox="0 0 160 96" aria-hidden="true" fill="#fff2d5" stroke="#17263a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${art[key]}</svg></figure>
        <strong>${title}</strong><span>${goal}</span>
        <footer>${COURSES[record.course].name} · ${fmt(record.score)} pts</footer></article>`;
    });
    const fresh=R.covers.map(([key],i)=>[i,d.archives[key]?.t||0]).sort((a,b)=>b[1]-a[1]);
    return '<p>Special editions keep the first run that earned them, even after the daily headlines roll off.</p><div class="pc-grid">'+fresh.map(([i])=>list[i]).join('')+'</div>';
  }

  function offers(d){
    const chosen=R.sponsors[d.sponsor];
    return `<p>Pick one deal in free Crash Arcade. Hit its goal for Gear credits and a sponsor spot on FF TV. Switch freely between runs.</p>
      <div class="pc-offers">${R.sponsors.map((s,i)=>`<button data-brand="${i}" aria-pressed="${i===d.sponsor}"><b>${s.name}</b><span>+${s.pay} credits</span><small>${s.goal}. ${s.tip}</small><small>${d.payouts[i]} paid · ${d.sponsor===i?'Signed':'Sign deal'}</small></button>`).join('')}</div>
      <p role="status" class="pc-status">${chosen?chosen.name+' will sponsor your next Arcade run.':'You’re currently independent.'} ${session?'Storage full. Changes last in this tab only.':''}</p>
      ${chosen?'<button data-brand="-1">Go independent</button>':''}`;
  }

  function cast(d,id){
    const v=R.challenger(d,id);
    return `<div class="pc-cast">${Studio.portrait(v.slot)}<div><strong>${v.name} · ${fmt(v.target)} pts</strong>
      ${COURSES[id].name} · ${v.wins} win${v.wins===1?'':'s'} in ${v.visits} run${v.visits===1?'':'s'}
      <em>${v.losses>0?v.losses%2&&v.target>4500?'One more miss lowers the target.':'Rematch · Best here '+fmt(v.peak):'Reach the target to win 4 credits.'}</em></div></div>`;
  }
  function rivals(){
    const d=read(),id=activeCourse.id;
    const rest=Object.keys(d.venues).filter(c=>c!==id);
    return `<section class="pc-rider"><div class="hh-eyebrow">Stunt Company · Guest appearances</div>
      <p>In free Arcade, beat all six performers at one venue to make the cover. Every win pays 4 Gear credits and brings in a new challenger. Two misses lower the target, down to 4,500.</p>
      ${cast(d,id)}${rest.length?`<details><summary>Other venues · ${rest.length}</summary>${rest.map(c=>cast(d,c)).join('')}</details>`:''}</section>`;
  }

  function paper(d){
    const id=activeCourse.id,v=R.challenger(d,id),client=R.sponsors[d.sponsor];
    const argument=['The floor seeks damages for loss of dignity.',
      'Plaintiff seeks reimbursement for a sign that clearly said “Don’t.”',
      'Exhibit A has rolled under the judge’s bench.',
      'The defense has requested a jury of your paramedics.',
      'Counsel objects to the phrase “just one more try.”',
      'The witnesses would like to know if you can do it again.'][(d.cases+5)%6];
    const summary=d.open?`Case ${d.cases} open · ${d.open} low-bill run${d.open===1?'':'s'} to dismiss`:d.cases?`${d.cases} case${d.cases===1?'':'s'} dismissed`:'No pending suits';
    const recent=RUN?.pressReceipt;
    const quote=recent&&G.state==='report'&&settings.banter!=='off'?['My other hip could beat that.','Give me my good pants and a rematch.','The judge was my chiropractor.','I demand a slower replay.','Nice. Did the building make it?','Fine, you can have my parking space.'][recent.slot]:'';
    return `<div class="pc-status">${quote?recent.win?`${recent.name} · “${quote}”`:`${recent.name} won by ${fmt(recent.target-recent.score)} pts. Try again.`:''}
      ${v.visits?`<p>Management · “${notice(id,v,d).join(' / ')}”</p>`:''}
      <div class="hh-eyebrow">Next up · Free Arcade</div>${cast(d,id)}
      ${client?`<p><b>${client.name}</b> · ${client.goal} for ${client.pay} credits</p>`:''}</div>
      <details class="pc-notice"><summary><b>Misstep Mutual</b> · ${summary}</summary>
      <p>Premium $${fmt(R.premium(d))} · ${d.claims} claim${d.claims===1?'':'s'}.</p>
      <p>${d.open&&d.plaintiff?`<b>${COURSES[d.plaintiff].name} v. Rider</b> · ${argument}`:'Your rates are safe. For now.'}</p>
      <p>Keep the hospital bill under $80,000 and property damage under $10,000 for two runs in a row to close a suit. A new claim resets the count. Premiums are fictional and cost no credits.</p>
      </details>`;
  }

  // Keep the current headline in the first viewport. All the new
  // navigation lives in the existing newspaper, outside the run report.
  function news(main){
    const feed=main.innerHTML;
    function render(view,focus){
      const d=read(),count=Object.keys(d.archives).length;
      main.innerHTML=`<nav class="pc-bar" aria-label="Gazette sections">
        ${[['paper','News'],['offers',d.sponsor===-1?'Sign a sponsor':'Sponsor'],['covers','Covers '+count+'/'+R.covers.length]].map(([key,label])=>`<button type="button" data-press="${key}" aria-pressed="${key===view}">${label}</button>`).join('')}</nav>
        ${session&&view!=='offers'?'<p class="pc-status">Storage full. Progress lasts only in this tab.</p>':''}
        ${view==='paper'?feed:view==='offers'?offers(d):cabinet(d)}`;
      if(view==='paper'){
        const article=main.querySelector('article')||main.querySelector('p');
        article.insertAdjacentHTML('afterend',paper(d));
      }
      for(const b of main.querySelectorAll('button[data-press]'))b.onclick=()=>render(b.dataset.press,'button[data-press="'+b.dataset.press+'"]');
      for(const b of main.querySelectorAll('button[data-brand]'))b.onclick=()=>{
        const next=read();
        next.sponsor=Number(b.dataset.brand);save(next);
        render('offers',next.sponsor<0?'button[data-press="offers"]':'button[data-brand="'+next.sponsor+'"]');
      };
      if(focus)main.querySelector(focus)?.focus();
    }
    render('paper');
  }
  return {aim,hide,finish,breaking,news,rivals,read,headline:R.headline,spot:i=>R.sponsors[i]?.spot};
})();
