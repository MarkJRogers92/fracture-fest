// Overdrive display. Circuit owns the modal and actions. All prices, goals,
// rewards and checkpoints come from Overdrive, shared with the run itself.
const OverdriveUI=(()=>{
  const num=n=>String(n).padStart(2,'0');
  const logo=`<svg viewBox="0 0 116 78" class="od-dial" aria-hidden="true">
    <g transform="translate(55 57)">
      <path d="M-44 16A47 47 0 1 1 44 16" fill="none" stroke="#243160" stroke-width="15"/>
      <path d="M-44 16A47 47 0 0 1 26 -39" stroke="#d5ff35" stroke-width="13" stroke-dasharray="6 2" fill="none"/>
      <path d="M27 -38A47 47 0 0 1 44 16" stroke="#ff5682" stroke-width="13" stroke-dasharray="6 2" fill="none"/>
      <path d="M-28 11A30 30 0 1 1 28 11" stroke="#8f8ff7" stroke-width="2" fill="none"/>
      <path d="M-9 -3L54 -29L3 6L-11 5Z" fill="#fff"/>
      <circle r="9" fill="#fff"/><circle r="5" fill="#151533"/>
    </g></svg>`;
  const tile=`<button id="overdrive-card">${logo}<strong>Overdrive</strong><span>Branching routes · Perk shop · Bosses</span><b aria-hidden="true">➜</b></button>`;
  const head=(tag,title,btn='Back')=>`<header><div><small>${tag}</small><h2 id="tour-name">${title}</h2></div><button type="button" id="tour-back" class="quiet">${btn}</button></header>`;
  const goal=(t,bonus)=>{
    const n=t.stops.length,[,id]=t.stops[n-1];
    return (n%5?'':'Boss · ')+Overdrive.goals[id][0]+(t.ultimate==='wild'&&n%5?' or perfect bail + signature':'')+' +'+fmt(bonus??Overdrive.reward(t,t.stops[n-1]));
  };
  // Keep the pit compact. The guide doubles as an inventory and orders
  // possible builds by the cards already owned and those on sale.
  function guide(t=null,shop=[]){
    if(t?.rules===1)return '<p class="od-kit">Classic shop · Complete this saved tour under the original rules. New runs include legendary pairs.</p>';
    const own=t?.perks??[],stock=shop.filter(c=>!c.sold).map(c=>c.id);
    const name=id=>Overdrive.perks[id][0];
    const combos=Overdrive.specialsFor(t).map(([a,b,title,effect])=>{
      const pair=[a,b],have=pair.filter(k=>own.includes(k)).length;
      const ready=have===1&&pair.some(k=>stock.includes(k));
      const state=have===2?'Active':ready?'In shop':have?'Need one':'';
      const parts=pair.map(k=>own.includes(k)?'<b>✓ '+name(k)+'</b>':name(k)).join(' + ');
      return {have,ready,html:`<div class="${have===2?'built':ready?'offered':''}"><strong>${title}</strong>${state?'<small>'+state+'</small>':''}
        <span>${parts}</span>${effect}</div>`};
    });
    combos.sort((a,b)=>b.have-a.have||Number(b.ready)-Number(a.ready));
    const count=combos.filter(c=>c.have===2).length;
    const head=t?'Build guide · '+count+' / '+combos.length+' pairs':combos.length+' legendary pairs';
    return `<details class="od-guide"><summary>${head}</summary>
      ${t&&own.length?'<div class="od-equipped">'+Overdrive.manifest(t)+'</div>':''}
      <p>Buy both perks to activate a pair. Each ★ perk upgrades automatically after two more clears.</p>
      <div class="od-combos">${combos.map(c=>c.html).join('')}</div>
      ${(!t||t.rules>=3)?`<details class="od-catalog"><summary>10 ultimate abilities</summary>
        <div class="od-combos">${Object.values(Overdrive.ultimates).map(([name,effect])=>'<div><strong>◆ '+name+'</strong><span>'+effect+'</span></div>').join('')}</div></details>`:''}
      </details>`;
  }
  function powers(t,hand){
    if(t.ultimate){
      const [name,desc]=Overdrive.ultimates[t.ultimate];
      return `<div class="od-boost"><b>◆ ${name}</b> ${desc}</div>`;
    }
    if(t.rules<3)return '';
    if(!hand.ults.length)return `<div class="od-progress"><b>Ultimate</b><span>${t.stars} / 3 goals</span>
      <i style="--pct:${100*t.stars/3}%"></i></div>`;
    return `<section class="od-ult" aria-labelledby="power-offer">
      <div class="od-sub" id="power-offer">Free ultimate <span>Pick one for the rest of this tour</span></div>
      <div class="od-picks">${hand.ults.map((id,i)=>{
        const [name,desc,path]=Overdrive.ultimates[id];
        return `<button type="button" data-od-buy="!${id}" ${i===0?'data-pad-default':''}>
          <svg viewBox="0 0 56 56" aria-hidden="true"><path d="${path}" fill="currentColor" fill-rule="evenodd"/></svg>
          <span><strong>${name}</strong>${desc}</span></button>`;
      }).join('')}</div></section>`;
  }
  function badges(t){
    if(t.rules===1)return '';
    const {active,items}=Overdrive.loadout(t);
    const live=active.filter(pair=>Overdrive.legendary.includes(pair));
    const upgrades=items.filter(c=>c.rank===2);
    const pending=items.filter(c=>c.next&&c.remaining===1);
    const labels=[
      ...pending.map(c=>c.name+' II in 1 clear'),
      ...live.map(([,,title])=>'⚡ '+title),
      ...upgrades.map(c=>c.name+' II')
    ];
    if(!labels.length)return '';
    // The build guide always contains the full inventory. A long endless
    // tour must leave enough room to actually see the shop.
    return `<div class="od-badges" aria-label="Active legendary combinations and upgrades">
      ${labels.slice(0,3).map(text=>'<b>'+text+'</b>').join('')}
      ${labels.length>3?'<span>+'+(labels.length-3)+' in build guide</span>':''}
    </div>`;
  }
  function starter(){
    return `<details class="od-builds"><summary>Guarantee a Stage 2 shop perk <span>Optional</span></summary>
      <p>Pick a route code to guarantee this perk in the first shop. Clear stage 1 to afford it.</p>
      <div>${Object.entries(Overdrive.presets).map(([code,id])=>{
        const [name,desc]=Overdrive.perk({rules:4},id);
        return `<button type="button" data-od-code="${code}"><strong>${name}</strong>${desc}<span>${code}</span></button>`;
      }).join('')}</div></details>`;
  }
  function intro(t){
    const r=Overdrive.record();
    return `<div class="od-view">
      ${head('Crash Circuit / Survival','Overdrive')}
      <div class="od-splash">${logo}<div><strong>Three lives.<br>Ten stages.</strong><span>Two bosses. Then go endless.</span></div></div>
      <ol class="od-rules">
        <li><b>One shot per stage</b>Hit the goal to earn cash. Miss and lose one life. Your run ends at zero.</li>
        <li><b>Build your loadout</b>Route B pays more. Buy ★ perks, then clear two goals to upgrade them.</li>
        <li><b>Draft an ultimate</b>Clear three goals. Pick a free power for the tour. Beat bosses at 5 and 10.</li>
      </ol>
      ${starter()}
      <label class="od-seed"><span>Route code<small>Optional · Replay a route</small></span><input id="od-seed" type="text" aria-label="Route code, up to 12 letters and numbers" autocomplete="off" autocorrect="off" maxlength="12" spellcheck="false" placeholder="Random"></label>
      <footer><div><small>${t?'Checkpoint · '+t.seed:'Start in the cart'}</small>
        <strong>${t?'Stage '+(t.stops.length+(t.result.retry?0:1))+' · '+t.lives+' ♥ · $'+t.cash:'Civic Center Steps'}</strong></div>
        ${t?'<button class="quiet" id="od-start">New run</button><button class="btn" id="od-resume" data-pad-default>Resume</button>':'<button class="btn" id="od-start" data-pad-default>Start run</button>'}
      </footer>
      <div class="od-stats"><span>Best <b>${fmt(r.best)}</b></span><span>Deepest <b>${r.depth}</b></span><span>Wins <b>${r.wins}</b></span></div>
      <details class="od-guide"><summary>Shop unlocks · ${r.unlocks.length} / ${Object.keys(Overdrive.unlocks).length}</summary>
      <div class="od-unlocks">${Object.entries(Overdrive.unlocks).map(([id,hint])=>{
        const [name,desc]=Overdrive.perks[id],owned=r.unlocks.includes(id);
        return `<div class="${owned?'earned':''}"><b>${owned?'★ ':''}${name}</b>${owned?desc:hint}</div>`;
      }).join('')}</div>
      </details>${guide()}</div>`;
  }
  function confirm(t){
    return `<div class="od-view">${head('Overdrive · '+t.seed,'Start over?','Cancel')}
      <p>Starting a new run replaces your checkpoint after stage ${t.stops.length}. Your records and permanent unlocks stay.</p>
      <footer><button id="od-resume" class="btn" data-pad-default>Resume</button><button id="od-replace" class="quiet">Replace run</button></footer></div>`;
  }
  // A five-stage sector. The paired nodes share the route cards' letters.
  // The first stage and mandatory boss are single gates.
  function map(t,n){
    const last=Math.ceil(n/5)*5;
    const lanes=i=>i===1||i%5===0?[0]:[0,1];
    const x=i=>44+(i-last+4)*118;
    const y=(i,l)=>lanes(i).length===1?34:l?53:15;
    let links='',dots='';
    for(let i=last-4;i<=last;i++){
      const past=i<n,now=i===n;
      dots+=`<text x="${x(i)}" y="88" fill="${now?'#fff':'#bfc8df'}">${num(i)}${i===last?' BOSS':''}</text>`;
      for(const l of lanes(i)){
        const a=x(i),b=y(i,l),visited=past&&t.route[i-1]===l;
        const ink=visited?(t.hits[i-1]?'#68f2d3':'#ff738d'):now?(l||i===last?'#ff8fae':'#d9ff50'):'#4c5270';
        if(i>last-4)for(const p of lanes(i-1)){
          const strong=(now||visited)&&t.route[i-2]===p;
          links+=`<path d="M${x(i-1)} ${y(i-1,p)}C${a-62} ${y(i-1,p)},${a-56} ${b},${a} ${b}" fill="none" stroke="${strong?ink:'#384464'}" stroke-width="${strong?4:2}"/>`;
        }
        const label=visited?(t.hits[i-1]?'★':'×'):i===last?'!':l?'B':'A';
        dots+=`<circle cx="${a}" cy="${b}" r="${now?14:12}" stroke="${ink}" stroke-width="2" fill="${now||visited?ink:'#131c36'}"/>
          <text x="${a}" y="${b+5}" fill="${now||visited?'#13152e':'#8a97b8'}">${label}</text>`;
      }
    }
    return `<svg role="img" aria-label="Stage ${n}. Boss at stage ${last}." viewBox="0 0 560 94" class="od-map" text-anchor="middle">${links+dots}</svg>`;
  }
  function pit(t,picture,message){
    const d=Overdrive.deal(t),e=d.event,n=t.stops.length+1;
    const stock=d.shop.map(c=>`<button data-od-buy="${c.id}" class="od-item" ${c.link&&!c.sold?'data-combo':''} data-tier="${c.tier}" ${c.disabled||c.sold?'disabled':''}>
      <span><svg viewBox="0 0 56 56" aria-hidden="true"><path d="${c.path}" fill="currentColor" fill-rule="evenodd"/></svg>
      ${c.sold?'Sold':c.id==='life'&&t.lives>=3?'Full':'$'+c.price}</span>
      <small>${Overdrive.tiers[c.tier]||'Service'}</small>
      <strong>${c.name}</strong>${c.desc}${c.evolution?'<i class="od-evo">★ II · '+c.evolution+'</i>':''}
      ${c.link?'<em>⚡ '+c.link+'</em>':''}</button>`).join('');
    const rental = Overdrive.rentalOffer(t);
    const rentBtn = rental ? `<button id="od-rent" ${t.cash < rental.price || t.rentalRide === rental.ride ? 'disabled' : ''}><span><strong>Ride rental · ${typeof Vehicles!=='undefined'?Vehicles.list().find(r=>r.id===rental.ride)?.name||rental.ride:rental.ride}</strong>Swap off the cart for the next stop</span><b>${t.rentalRide===rental.ride?'Rented':'$'+rental.price}</b></button>` : '';
    const bossMod = d.boss ? Overdrive.bossFx(t, n) : null;
    const bossTag = bossMod ? `<div class="od-boss-fx"><b>${bossMod.name}</b> · ${bossMod.desc}</div>` : '';
    return `<div class="od-view">
      ${head('Overdrive / '+(n>10?'Endless · Stage '+num(n):'Stage '+num(n)+' of 10'),t.result.won?'Go endless':'Pit stop')}
      <div class="od-stats"><span><b>${t.lives} ♥</b> left</span><span><b>$${t.cash}</b> cash</span><span><b>${fmt(t.total)}</b> pts</span></div>
      ${map(t,n)}
      ${powers(t,d)}
      ${badges(t)}
      ${stock?`<div class="od-sub">Perk shop <span role="status">${message||(t.rules>=4&&n===2?'★ Upgrade after 2 clears':'Select a perk to buy')}</span></div><div class="od-stock">${stock}</div>`:''}
      ${e?`<button id="od-event" ${e.disabled||e.taken?'disabled':''}><span><strong>${e.title}</strong>${e.desc}</span><b>${e.taken?'Taken':'Accept'}</b></button>`:''}
      ${rentBtn}
      <div class="od-sub">${d.boss?'Boss challenge':'Pick a route'} <span>Miss costs 1 life</span></div>
      ${bossTag}
      <div class="od-options">${d.dest.map((stop,i)=>{
        const [course,id]=stop;
        return `<button data-od-route="${i}" ${i||d.ults.length?'':'data-pad-default'}>${picture(course)}
          <span><small>${d.boss?'Boss · Must clear':i?'B / Hard':'A / Standard'}</small>
          <strong>${COURSES[course].name}</strong>${Overdrive.goals[id][0]}${d.boss?`<em>${Overdrive.tip(stop,null,0,safetyKey('Shift','LT','Pose'))}</em>`:''}
          <b>+${fmt(Overdrive.reward(t,stop))} pts · $${Overdrive.pay(t,stop)}</b></span></button>`;
      }).join('')}</div>
      <div class="od-kit">${t.saved?'Checkpoint saved until launch':'Checkpoint unavailable'}</div>
      ${guide(t,d.shop)}</div>`;
  }
  function report(t,r){
    const title=r.rewind?'Free rewind':r.lost?'Run over':r.won?'Champion':r.retry?'Rematch':r.boss?'Boss cleared':'Stage '+num(t.stops.length);
    return `<section class="tour-score od-report" aria-label="Overdrive"><div><span>Overdrive · ${title}</span><b>${fmt(r.sum)} pts</b></div>
      <p>${r.hit?'★ '+(t.ultimate==='wild'&&!Overdrive.goals[t.stops.at(-1)[1]][1](RUN)?'Wild Card +'+fmt(r.bonus):goal(t,r.bonus))+' · +$'+r.gain:'Missed · '+Overdrive.goals[t.stops.at(-1)[1]][0]+(r.rewind?' · No life lost. Retry this stage.':' · −1 life'+(r.gain?' · +$'+r.gain:''))}</p>
      ${typeof RUN!=='undefined'&&(RUN?.odKit?.bounced||RUN?.odKit?.launchCount)?'<p class="od-upgraded">'+[RUN.odKit.bounced&&'OSHA launches ×'+RUN.odKit.bounced,RUN.odKit.launchCount&&'Third Gear ×'+RUN.odKit.launchCount].filter(Boolean).join(' · ')+'</p>':''}
      ${r.boss&&!r.hit?'<p>Boss miss · No points banked. '+Overdrive.tip(t.stops.at(-1),RUN,G.charge,safetyKey('Shift','LT','Pose'),safetyKey('Shift','LT','Bounce'))+'</p>':''}
      ${r.healed?'<p>◆ Nine Lives · +1 life</p>':''}
      ${!t.ultimate&&t.hand?.ults.length?'<p class="od-upgraded">◆ Choose a free ultimate at the pit stop</p>':''}
      ${r.loot?'<p>Includes $'+r.loot+' from props and fractures</p>':''}
      ${r.evolved?.length?'<p class="od-upgraded">★ Level II · '+r.evolved.join(' · ')+'</p>':''}
      ${r.won?'<p>Both bosses cleared! Keep your perks and push for the next boss at stage 15.</p>':''}
      ${r.unlocks.length?'<p>Shop unlocked · '+r.unlocks.join(' · ')+'</p>':''}
      <div>${t.lives} ♥ left · $${t.cash} cash · ${t.stars} ★ · Route code ${t.seed}</div></section>`;
  }
  function manifest(t){
    const boss = Overdrive.bossFx(t);
    return `<strong>Overdrive · Stage ${t.stops.length} · ${t.lives} ♥ · $${t.cash}</strong><div>${goal(t)} · Miss costs 1 life</div>` +
      (boss ? `<div class="od-boss-fx">${boss.name} · ${boss.desc}</div>` : '') + Overdrive.manifest(t);
  }
  let line;
  function hud(t,r){
    if(!line){
      line=document.createElement('div');line.id='od-hud';
      $('scorelbl').after(line);
    }
    const hit=Overdrive.achieved(t,r);
    let text=hit&&!Overdrive.goals[t.stops.at(-1)[1]][1](r)?'✓ Wild Card':(hit?'✓ ':'')+Overdrive.progress(t,r);
    const k=r.odKit;
    if(hit&&k?.kickstart&&(k.launchCount||0)<k.kickstart&&G.state==='ragdoll')
      text+=' · Launch '+r.style.seen.size+'/'+(3+2*(k.launchCount||0));
    if(line.classList.contains('od-met')!==hit)line.classList.toggle('od-met',hit);
    if(line.textContent!==text)line.textContent=text;
  }
  function clear(){line?.remove();line=null}
  return {tile,intro,confirm,pit,report,goal,hud,clear,manifest};
})();

{
  const css=document.createElement('style');
  css.textContent=`
  #circuit #overdrive-card{display:flex;gap:12px;width:100%;margin-top:11px;padding:4px 14px;align-items:center;border:1px solid #ebffac;border-radius:9px;box-shadow:0 3px #74963e;background:linear-gradient(112deg,#281c61 0 15%,#baf132 15% 17%,#d7fc49 17%);color:#171436;font:800 12px Inter,system-ui}
  #overdrive-card strong{font:21px/1 Bungee,system-ui;letter-spacing:-.04em;transform:skew(-8deg)}
  #overdrive-card svg{width:12%;margin-right:5%}
  #overdrive-card b{font-size:22px;margin-left:auto}
  #circuit #overdrive-card:hover{filter:brightness(1.1)}
  #circuit:has(.od-view){width:min(764px,95vw);background:radial-gradient(ellipse at 18% -20%,#432575 0,transparent 55%),#10132c;border-color:#686191}
  #circuit:has(.od-view):before{background:repeating-linear-gradient(115deg,#ccf93e 0 16px,#141533 16px 24px);height:10px}
  #circuit .od-view header{padding:13px 0}
  #circuit .od-view h2{transform:skew(-8deg);margin-left:3px;text-shadow:0 4px #7238bc}
  #circuit .od-view small{color:#dbff5b}
  #circuit .od-view .btn{background:#d4fc43;color:#20143a;box-shadow:0 4px #709329}
  #circuit .od-view footer{border-color:#525275;padding-top:12px;margin-bottom:16px}
  #circuit .od-view footer>div{flex:1}
  #circuit .od-view footer strong{color:#fff}
  .od-builds{margin:0 0 8px;border-top:1px solid #514d77;color:#ecf2ff}
  .od-builds summary{cursor:pointer;font-size:14px;font-weight:800;padding:12px 0}
  .od-builds summary span{font-size:12px;font-weight:600;float:right;color:#c5cbeb}
  .od-builds p{margin:0 0 10px;color:#c5cbeb;font-size:13px}
  .od-builds>div{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin-bottom:12px}
  .od-builds button{font:600 13px/1.3 Inter,system-ui;text-align:left;background:#232744;color:#d9e5fc;border:1px solid #525675;padding:11px;border-radius:7px;display:flex;flex-direction:column}
  .od-builds button strong{font-size:14px;color:#fff;margin-bottom:4px;overflow-wrap:anywhere}
  .od-builds button span{font-size:12px;font-weight:800;color:#d6fe58;letter-spacing:.08em;margin-top:auto;padding-top:9px}
  .od-badges span{align-self:center;color:#d0d7ee;font-size:12px}
  @media(max-width:600px){.od-builds>div{grid-template-columns:repeat(2,minmax(0,1fr))}.od-builds button{padding:8px;font-size:12px}}
  @media(max-width:360px){.od-builds>div{grid-template-columns:1fr}}
  .od-seed{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;gap:10px;font-weight:800}
  #circuit .od-view .od-seed small{color:#c5cbeb;font-size:11px;text-transform:none;letter-spacing:0;font-weight:600;margin:1px 0}
  #od-seed{border:1px solid #615d8b;background:#0b1126;color:white;border-radius:8px;text-transform:uppercase;padding:8px 10px;width:10.7em;font:800 16px/1 Inter,system-ui}
  #od-seed::placeholder{color:#a5aeca;text-transform:none}
  .od-splash{padding:15px;display:flex;align-items:center;gap:22px;position:relative;overflow:hidden;background:repeating-linear-gradient(114deg,#ffffff09 0 2px,transparent 2px 6px),linear-gradient(114deg,#352086 0 29%,#8d65ff 29% 32%,#d9ff4f 32% 94%,#ff4c86 94%);border-radius:10px;color:#191532}
  .od-splash svg{width:24%;margin-right:7%;transform:skew(-9deg);filter:drop-shadow(0 5px #161436)}
  .od-splash strong{display:block;font:clamp(25px,5vw,40px)/.98 Bungee,system-ui;letter-spacing:-.05em;transform:skew(-8deg);margin-bottom:5px}
  .od-splash span{font-weight:800}
  .od-rules{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;padding:0;list-style:none;font-size:13px;color:#d5d9ef;margin:18px 0}
  .od-rules b,.od-unlocks b,#od-event strong{display:block;font-weight:900;font-size:14px;color:white;margin-bottom:3px}
  .od-stats{display:flex;align-items:center;justify-content:space-around;border-block:1px solid #534685;padding:8px 0;background:#0d1029aa;color:#c6caeb;font-size:13px}
  .od-stats b{font:18px/1 Bungee,system-ui;color:#ddfc56;vertical-align:middle}
  .od-stats span:first-child b{color:#ff8ea9}
  .od-stats span:last-child b{color:white}
  .od-sub{display:flex;align-items:center;justify-content:space-between;margin:13px 0 8px;gap:10px;color:#f8f7ff;font:17px/1.16 Bungee,system-ui}
  .od-sub span,.od-kit{font:700 12px/1.28 Inter,system-ui;color:#c5cbeb}
  .od-sub span{text-align:right;max-width:60%}
  .od-kit{margin-top:10px}
  .od-unlocks,.od-options,.od-stock{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
  .od-unlocks>div{font-size:12px;padding:8px 12px;border-left:3px solid #8276b1;background:#262444;color:#cbd0f5}
  .od-unlocks .earned{border-color:#cbfa55;color:#d9ff6c}
  .od-map{display:block;width:100%;max-height:105px;margin:10px auto 0;font:900 15px Inter,system-ui}
  .od-stock{grid-template-columns:repeat(3,minmax(0,1fr))}
  .od-stock:has(> :nth-child(4)){grid-template-columns:repeat(4,minmax(0,1fr))}
  .od-item,.od-options button,#od-event{padding:11px;border:1px solid var(--ink);border-radius:9px;font:600 13px/1.3 Inter,system-ui;text-align:left;color:#f1f5ff;background:linear-gradient(130deg,var(--bg),#191e39 78%)}
  .od-item{--ink:#9ce8e8;--bg:#20555c;display:flex;flex-direction:column;overflow-wrap:anywhere}
  .od-item[data-tier="1"]{--ink:#dfbfff;--bg:#562e89}
  .od-item[data-tier="2"]{--ink:#ffe263;--bg:#8e4322}
  .od-item[data-tier="3"]{--ink:#ff8b99;--bg:#a0204b}
  .od-item span{display:flex;align-items:center;justify-content:space-between;width:100%;color:var(--ink);font:18px/1 Bungee,system-ui;margin-bottom:4px}
  .od-item svg{height:34px;width:34px}
  #circuit .od-view .od-item small,#circuit .od-options small{color:var(--ink);font-size:10px;letter-spacing:.08em;margin:0 0 3px}
  .od-item strong,.od-options strong{display:block;font-weight:900;font-size:15px;line-height:1.12;margin:0 0 5px;color:#fff}
  .od-item em{color:#f9d36d;display:block;border-top:1px dashed #fff6;margin-top:5px;padding-top:5px}
  #circuit .od-view button:disabled{cursor:default;filter:saturate(.45);opacity:.7}
  .od-view button:enabled:hover{box-shadow:inset 0 0 0 2px #fff;filter:brightness(1.16)}
  #od-event,#od-rent{--ink:#ffa0bd;--bg:#6a284f;display:flex;margin:9px 0 0;width:100%;align-items:center;justify-content:space-between;gap:12px;padding:8px 13px}
  #od-rent{--ink:#7df2db;--bg:#164a52}
  #od-event strong,#od-rent strong{margin:0}
  #od-event b,#od-rent b{font:14px Bungee,system-ui;color:var(--ink)}
  .od-boss-fx{margin:0 0 8px;padding:6px 10px;border-radius:7px;background:#3a1c42;border:1px solid #ff8fae;color:#ffe6ef;font:700 12px/1.3 Inter,system-ui}
  .od-options button{--ink:#d9ff50;--bg:#31442b;display:flex;gap:12px;align-items:center;padding:0;overflow:hidden}
  .od-options button:last-child{--ink:#ff9db8;--bg:#592850}
  .od-options button:only-child{grid-column:1/-1}
  .od-options span{display:block;padding:11px 7px 11px 0}
  .od-options svg{flex:none;width:32%;align-self:stretch;height:auto;min-height:98px;overflow:hidden;background:#1c2235}
  .od-options em{display:block;font-style:normal;margin-top:5px;color:#dcdef5;font-size:12px}
  .od-options b{display:block;color:var(--ink);margin-top:4px}
  #od-hud{display:inline-block;background:#191430df;border:1px solid #adbc56;padding:3px 8px;color:#dbff55;border-radius:5px;font:800 12px/1.2 Inter,system-ui;margin-top:4px}
  #od-hud.od-met{background:#cbfc48;color:#112027;border-color:#e9ffad}
  #scorebox:has(#od-hud) #scorelbl{letter-spacing:1.2px}
  .od-report{background:#1c1938;border-left:4px solid #d7fe42;color:#eef3ff}
  .od-report>div:first-child{color:#d7fe42}
  .od-report p{margin:5px 0}
  @media(max-width:620px){
    #circuit #overdrive-card{gap:5px;padding:3px 10px;font-size:10px}
    #overdrive-card strong{font-size:16px}
    #overdrive-card span{font-size:0}
    #overdrive-card span:after{content:'· Perk shop';font-size:11px}
    #circuit .od-view header{padding:9px 0}
    #circuit .od-view small{font-size:10px}
    #circuit .od-view footer strong{font-size:12px}
    #circuit .od-view footer{gap:6px}
    #circuit .od-view footer .quiet{padding-inline:7px}
    #circuit .od-view footer small{overflow-wrap:anywhere}
    #circuit .od-view .od-seed small{font-size:10px}
    #od-seed{width:50%;min-height:44px}
    .od-splash{padding:12px;gap:8px;font-size:12px}
    .od-splash svg{flex:none;width:22%;margin-right:10%}
    .od-splash strong{font-size:clamp(20px,6vw,31px)}
    .od-rules{grid-template-columns:1fr;gap:10px;margin:13px 0}
    .od-rules b{margin-bottom:0}
    .od-stats{font-size:11px}
    .od-stats b{font-size:14px}
    .od-sub{font-size:14px;margin:11px 0 6px}
    .od-sub span,.od-kit{font-size:11px}
    .od-unlocks,.od-options,.od-stock{gap:6px}
    .od-stock:has(> :nth-child(4)){grid-template-columns:repeat(2,minmax(0,1fr))}
    .od-stock:has(> :nth-child(4)) .od-item span{font-size:15px}
    .od-unlocks>div{padding:6px;font-size:11px}
    .od-item{font-size:11px;padding:7px}
    .od-item strong,.od-unlocks b{font-size:13px}
    .od-item span{font-size:14px}
    .od-item svg{width:23px;height:23px}
    #circuit .od-view .od-item small{font-size:9px;letter-spacing:.02em}
    .od-options button{display:flex;flex-direction:column;align-items:stretch;gap:0;font-size:12px}
    .od-options button:only-child{flex-direction:row;align-items:center}
    .od-options span{padding:8px}
    .od-options strong{font-size:14px}
    .od-options svg{display:block;width:100%;height:63px;min-height:0}
    .od-options button:only-child svg{width:35%;height:auto}
    #od-hud{font-size:11px}
  }
  @media(max-width:370px){
    #overdrive-card span:after{content:''}
    .od-item{padding:6px}
    .od-item strong{font-size:12px;hyphens:auto}
    .od-item span{font-size:12px}
    .od-stats b{font-size:13px}
  }
  .od-progress,.od-boost{display:flex;align-items:center;gap:8px;margin:8px 0;color:#bce2ff;font:600 12px/1.3 Inter,system-ui}
  .od-progress b,.od-boost b{color:#6df5e2}
  .od-progress i{height:5px;flex:1;background:linear-gradient(to right,#6df5e2 var(--pct),#3a4769 var(--pct));border-radius:4px}
  .od-boost{align-items:baseline;background:#152947;padding:9px;border-radius:7px}
  .od-boost b{flex:none}
  .od-ult{padding:10px;background:linear-gradient(110deg,#074956aa,#47187899);border-radius:12px;border:1px solid #69ebe5}
  .od-ult .od-sub{margin:0 0 8px;color:#9affef}
  .od-picks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
  .od-picks button{display:flex;align-items:start;gap:7px;background:#121c38;border:1px solid #756bba;border-radius:9px;padding:10px 8px;color:#d4e4fc;font:600 12px/1.3 Inter,system-ui;text-align:left;overflow-wrap:anywhere}
  .od-picks button strong{display:block;color:#fded92;font-size:15px;margin-bottom:4px}
  .od-picks button svg{flex:none;width:24px;color:#6df5e2}
  @media(max-width:620px){.od-picks{grid-template-columns:1fr;gap:5px}.od-picks button{align-items:center;padding:6px}.od-picks button strong{font-size:14px;margin-bottom:2px}.od-boost{display:block}.od-boost b{display:block}}
  .od-guide{border-block:1px solid #545578;margin-top:13px;background:#10132c;color:#dce1f4}
  .od-guide+.od-guide{border-top:none;margin-top:0}
  .od-guide summary{cursor:pointer;color:#fff1a5;font-weight:850;padding:12px 6px;line-height:20px}
  .od-builds summary:focus-visible,.od-guide summary:focus-visible{outline:2px solid #fff}
  .od-guide p{font-size:13px;margin:2px 6px 12px}
  .od-equipped{font-size:12px;padding:0 6px 9px}
  .od-equipped b{color:#d9ff50}
  .od-equipped div{margin-bottom:4px}
  .od-combos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;padding-bottom:9px}
  .od-combos>div{background:#232847;border-left:3px solid #575684;border-radius:4px;padding:9px 10px;font-size:12px;overflow-wrap:anywhere;line-height:1.25}
  .od-combos>div.built{background:#1b454a;border-color:#6bfacb}
  .od-combos>div.offered{background:#452557;border-color:#ffca80}
  .od-combos strong{color:white;font-size:14px}
  .od-combos span{display:block;color:#c7cdeb;margin:4px 0}
  .od-combos b{color:#88ffd8}
  #circuit .od-combos small{display:inline-block;font-size:9px;padding-left:9px;vertical-align:1px;margin:0;letter-spacing:.06em}
  .od-badges{display:flex;gap:4px;margin:9px 0 0;flex-wrap:wrap}
  .od-badges b{background:#432a55;color:#ffe782;border:1px solid #855580;border-radius:6px;font-size:12px;padding:3px 6px}
  .od-item .od-evo{display:block;color:#9ff4ed;margin-top:6px;font:700 12px/1.22 Inter,system-ui}
  .od-item em{font:800 12px/1.25 Inter,system-ui}
  #circuit .od-view .od-item[data-combo]:enabled{box-shadow:0 0 0 2px #ffd452}
  #circuit .od-view .od-item[data-combo]:hover{box-shadow:0 0 0 2px white}
  .od-report .od-upgraded{color:#94ffdd}
  @media(max-width:620px){
    .od-combos{grid-template-columns:minmax(0,1fr)}
    .od-stock:not(:has(> :nth-child(4))){grid-template-columns:minmax(0,1fr)}
    .od-stock:not(:has(> :nth-child(4))) .od-item{display:block;padding:9px 10px;line-height:1.32;font-size:12px}
    .od-stock:not(:has(> :nth-child(4))) .od-item span{width:auto;float:right;gap:6px;margin-left:7px}
    .od-stock:not(:has(> :nth-child(4))) .od-item strong{font-size:14px;margin-bottom:3px}
    .od-item .od-evo,.od-item em{font-size:11px}
  }
  `;
  document.head.append(css);
}
