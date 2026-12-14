import {features as leadSets,otherSets,stages as takeGoals,approach as takeHints,progress as loadStamps,result as scoreTake} from './modules/reactions.mjs';

// Capture the changes the player earned, never a collection of live Rapier
// handles. A retry restores the last accepted layout, starting at rest.
const Wreck=(()=>{
  const key='ff-reactions-v1';
  let book=loadStamps(), booked=null, live=null;
  try{book=loadStamps(JSON.parse(localStorage.getItem(key)))}catch{}
  const pool=new Map();
  const specs={
    forklift:[1.55,2,2.55,54,'Forklift'], crate:[.82,.82,.82,2.7,'Wholesale goods'],
    trolley:[1.35,1.1,1,18,'Dessert trolley'], dj:[2.5,1.35,1,16,'DJ booth'],truss:[5,.6,.55,12,'Dance lights'],
    return:[1.65,1.25,1.5,36,'Ball return'],ball:[.78,.78,.78,7,'Bowling ball'],
    cart:[.8,1,1.25,16,'Bargain cart'],kiosk:[1.6,1.35,1,8,'Sale display'],
    ramp:[2.85,.23,3.8,14,'Launch shelf'],panel:[2.85,1.65,.18,5,'Breakaway wall']
  };
  const active=()=>!!booked;
  const stage=()=>booked?.stage??0;
  const venue=()=>activeCourse.id;
  const start=id=>{booked={id,stage:0}};
  const accept=r=>{
    if (!r.last) CrashKit.carry();
    if (r.last) delete booked.receipt;
    booked.stage=r.last?0:r.next;
    booked.panels=r.last?null:r.panels;
  };
  function clear(){
    live=null;
    for(const m of pool.values())m.visible=false;
  }
  function arm(){
    const id=venue();
    const drive=Circuit.overdrive&&RUN.odKit?.rules===4;
    const free=RUN.aftertouch&&!Circuit.active&&!Party.active&&!Studio.active&&!DoubleTake.dedicated;
    if((free||drive||active()) && (leadSets[id]||otherSets[id])){
      RUN.reaction={id,mask:0,points:0,advanced:false};
    }
  }
  function prop(kind,key,x,y,z,fixed=false,rx=0){
    const [w,h,d,mass,name]=specs[kind],tag=kind+'-'+key;
    if(!pool.has(tag)){
      const mesh=SetProps.make(kind);mesh.name='Wreck / '+tag;scene.add(mesh);pool.set(tag,mesh);
      mesh.castShadow=true;mesh.receiveShadow=true;
    }
    const mesh=pool.get(tag);
    mesh.visible=true;mesh.position.set(x,y,z);mesh.rotation.set(rx,0,0);
    const body=(fixed?RAPIER.RigidBodyDesc.fixed():RAPIER.RigidBodyDesc.dynamic())
      .setTranslation(x,y,z).setRotation(mesh.quaternion).setCcdEnabled(true).setLinearDamping(.06).setAngularDamping(.3);
    const b=world.createRigidBody(body);
    const surf={name,hard:kind==='panel'?.41:.79,metal:kind==='forklift'};
    const shape=kind==='ball'?RAPIER.ColliderDesc.ball(w/2):RAPIER.ColliderDesc.cuboid(w/2,h/2,d/2);
    const rolling=['ball','cart','trolley','forklift'].includes(kind);
    shape.setMass(mass).setFriction(rolling?.09:.52).setRestitution(kind==='ball'?.52:.16)
      .setCollisionGroups(groups(GRP.PROPS,0xffff)).setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS)
      .setContactForceEventThreshold(110);
    if(rolling)shape.setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min);
    const c=world.createCollider(shape,b);surfByHandle.set(c.handle,surf);
    propBodies.push({b,mesh,pr:{surf,pos:mesh.position.clone(),setPiece:true}});
    live.ids.set(c.handle,key); live.items[key]=b;
    if(!fixed)b.sleep();
    return b;
  }
  function setup(){
    clear();
    const r=RUN?.reaction;
    if(!r||r.id!==venue())return;
    Object.assign(r,{advanced:false,points:0,mask:0});
    live={r,items:{},ids:new Map(),hits:new Set(),rider:new Set(),startSplash:Mall.splashes,at:0,delay:0,
      bases:propBodies.filter(p=>p.b.isDynamic()&&p.pr.pos&&!p.pr.dress&&!p.pr.glassChunk)};
    if(active()){
      // The wall pieces stay exactly where they came to rest. Unstable
      // pieces, including out-of-bounds debris, are swept to the sidelines.
      if(stage()===0){
        prop('panel','low',0,.84,1.35,true);
        prop('panel','high',0,2.5,1.35,true);
      }else{
        for(const [i,tag] of ['low','high'].entries()){
          const pose=booked.panels?.[i];
          if(pose){
            const b=prop('panel',tag,...pose.xyz);
            b.setRotation(pose.q,false);
            pool.get('panel-'+tag).quaternion.copy(pose.q);
          }else prop('panel',tag,i?2.85:-2.85,.14,1.9,true,Math.PI*.49);
        }
      }
      if(stage()<2)prop('ramp','shelf',0,1.905,4.6,true,-Math.PI/2);
      else {
        // The belt gives even the shortest launch much more speed. The
        // mall's shelf hooks onto the mezzanine, high above the lower tile.
        const mall=r.id==='mall';
        prop('ramp','kicker',0,mall?2.93:.94,mall?2.05:2.92,true,mall?-.36:-.45);
      }
    }
    if(r.id==='barn'){
      prop('forklift','truck',0,1.01,9.87,true);
      for(let i=0;i<6;i++)prop('crate','pack'+i,(i%3-1)*.85,.416+Math.floor(i/3)*.825,15.35);
    }else if(r.id==='wedding'){
      prop('trolley','cake',0,.56,10.4,true);
      prop('dj','music',0,.68,13.28);
      prop('truss','rig',0,5.4,14.96,true);
    }else if(r.id==='bowling'){
      prop('return','slot',0,.63,15.55,true);
      for(const s of [-1,1])prop('ball','ball'+s,s*1.35,.4,15.44,true);
    }else if(r.id==='mall'){
      prop('kiosk','sale',0,.68,6.54);
      for(const s of [-1,1])for(let i=0;i<3;i++)prop('cart','rush'+s+i,s*(3.1+i*.92),.51,3+i*.23,true);
    }
  }
  function contact(a,b,F){
    if(!live||!live.ids.size||F<175)return;
    if(live.ids.has(a))touch(a,b);
    if(live.ids.has(b))touch(b,a);
  }
  function touch(ours,theirs){
      const tag=live.ids.get(ours);
      if(!tag)return;
      if(riderByHandle.has(theirs))live.rider.add(tag);
      if(cartHandles.has(theirs)||riderByHandle.has(theirs))live.hits.add(tag);
      const other=live.ids.get(theirs);
      if(other)live.hits.add(tag+'-'+other);
      if(surfByHandle.get(theirs)===MALL_SURF.fountain)live.hits.add('water');
      if((tag.startsWith('ball')&&surfByHandle.get(theirs)?.name==='Bowling pin'))live.hits.add('pinball');
      if(tag.startsWith('rush')&&[MALL_SURF.table,MALL_SURF.chair].includes(surfByHandle.get(theirs)))live.hits.add('lunch');
  }
  function kick(b,x,y,z,spin=0){
    if(b.isFixed())b.setBodyType(RAPIER.RigidBodyType.Dynamic,true);
    b.setLinvel({x,y,z},true);
    if(spin)b.setAngvel({x:spin,y:spin*.37,z:spin*.51},true);
  }
  function celebrate(p,name,detail,quiet=false){
    const point=V3(p.x,p.y,p.z);
    if(!settings.motion)spawnDust(point,quiet?5:10,3.4,0xffb431);
    spawnText(point.add(V3(0,1.25,0)),name.toUpperCase(),detail,'#ffd96c',true);
    SFX.play('bench',{rate:quiet?1.38:.84,gain:.46,cool:.16});
    Crowd.hype(quiet?.035:.08);
  }
  function earn(n,p){
    const {r}=live;
    if(r.mask&(1<<n))return;
    const points=[750,1750,5000][n];
    r.mask|=1<<n;r.points+=points;RUN.score+=points;
    const name=(leadSets[r.id]||otherSets[r.id])[n];
    if(n===0){
      live.at=G.simT;
      if(RUN.odKit)DriveKit.pad(p);
    }
    if(n===2){SFX.play('cheer',{gain:.6,cool:1});HUD.pop(name.toUpperCase(),'Secret reaction  +5,000');}
    else celebrate(p,name,'+'+fmt(points),n===0);
  }
  function relay(){
    const {items:a,hits,r}=live;
    if(r.advanced)return;
    if(stage()===0 && (hits.has('low')||hits.has('high'))){
      for(const [b,s] of [[a.low,-1],[a.high,1]])kick(b,s*6,2.4,3,4*s);
      celebrate(a.high.translation(),'Shortcut open','Next take keeps it');
    }else if(stage()===1 && hits.has('shelf')){
      kick(a.shelf,0,1,-2,-3.8);
      celebrate(a.shelf.translation(),'Ramp down','Use it on the next take');
    }else if(stage()===2 && hits.has('kicker')){
      if(live.rider.has('kicker')){
        for(const k of ORDER){const b=RB[k],v=b.linvel();b.setLinvel({x:v.x,y:Math.max(v.y,6.3),z:Math.max(v.z,7.6)},true)}
        Aerial.refill(.85);
      }else{
        const v=cartBody.linvel();cartBody.setLinvel({x:v.x,y:Math.max(v.y,5.9),z:Math.max(v.z,9)},true);
      }
      celebrate(a.kicker.translation(),'Flying stock','Ramp stunt');
    }else return;
    r.advanced=true;
  }
  function feature(){
    const {items:a,hits,r}=live,age=G.simT-live.at;
    if(r.id==='barn'){
      if(!r.mask && (RUN.barnShelves||hits.has('truck')||RUN.barnGoods>=2)){
        const b=a.truck;
        earn(0,b.translation());kick(b,0,.32,12);
        b.setEnabledRotations(false,true,false,true);
        SFX.play('cart',{gain:.32,cool:.4});
      }
      if(r.mask===1&&age>.045){
        const p=a.truck.translation();
        if(p.z<15.4&&age<1.5){const v=a.truck.linvel();a.truck.setLinvel({x:clamp(-p.x*3,-2,2),y:v.y,z:10.5},true)}
        if(p.z>13.43||hits.has('truck-pack1')||hits.has('pack1')){
          earn(1,p);
          for(let i=0;i<6;i++)kick(a['pack'+i],(i%3-1)*3,3+i*.52,5+i*.5,i-2.5);
        }
      }
      if(r.mask===3&&RUN.barnVend&&RUN.style.rebounds)earn(2,a.truck.translation());
    }else if(r.id==='wedding'){
      if(!r.mask&&(RUN.trip?.seen.size||hits.has('cake'))){
        earn(0,a.cake.translation());kick(a.cake,0,.6,13);
      }
      if(r.mask===1&&age>.035&&(hits.has('cake-music')||a.cake.translation().z>12.16||hits.has('music'))){
        earn(1,a.music.translation());kick(a.music,3,4,3,4);kick(a.rig,0,-3,.4,.46);
        if(AU.ctx)AU.tone('sine',180,46,.36,.42);
      }
      if(r.mask===3&&RUN.tricks.length&&live.bases.some(({b,pr})=>pr.surf?.name==='Champagne coupe'&&b.translation().y<.81))earn(2,a.rig.translation());
    }else if(r.id==='bowling'){
      if(!r.mask&&(RUN.pinCount>=3||hits.has('slot'))){
        earn(0,a.slot.translation());live.pins=RUN.pinCount;
        for(const s of [-1,1])kick(a['ball'+s],-s*1.8,1.35,-14,-12);
        SFX.play('foam',{gain:.46,cool:.2});
      }
      if(r.mask===1&&age>.05&&(hits.has('pinball')||RUN.pinCount>live.pins||RUN.strike||hits.has('slot')))earn(1,a.slot.translation());
      if(!live.ejected&&!G.riderAttached&&live.rider.has('slot')){
        live.ejected=true;
        for(const k of ORDER){
          const b=RB[k];b.setLinvel({x:clamp(b.linvel().x,-2,2),y:6.2,z:-13.6},true);
        }
        Aerial.refill(1);SFX.play('foam',{gain:.62,rate:.73});
        earn(1,a.slot.translation());earn(2,a.slot.translation());
      }
    }else if(r.id==='mall'){
      if(!r.mask&&(hits.has('sale')||hits.has('water')||RUN.hits['Fountain']||Mall.splashes>live.startSplash||RUN.hits['Fountain rim']||RUN.hits['Fountain jet'])){
        earn(0,a.sale.translation());kick(a.sale,1.3,4.2,6,4);live.wave=0;
      }
      if(r.mask&&live.wave<3&&G.simT-live.at>=live.wave*.18){
        const i=live.wave++;
        for(const s of [-1,1])kick(a['rush'+s+i],-s*(i===0?3.4:i===1?1.8:.44),i===0?5:3.4,12+i);
      }
      if(r.mask===1&&live.wave===3&&(hits.has('water')||a.rush12.translation().z>9||a['rush-12'].translation().z>9))earn(1,a.rush12.translation());
      if(r.mask===3&&hits.has('lunch')&&(RUN.hits['Food court table']||RUN.hits['Food court chair']))earn(2,a.rush12.translation());
    }
  }
  function secondary(){
    const {r,bases}=live,id=r.id;
    const arcade=!!RUN.property;
    let hits=RUN.trip?.seen.size ?? (id==='trampoline'?RUN.boosts:id==='furniture'?RUN.stacks+RUN.chairs:
      arcade?RUN.property.hits:RUN.wrecks+RUN.glass.size);
    // Circuit stages without collateral props use distinct post-bail impacts.
    if(!arcade && !RUN.trip && !['furniture','trampoline'].includes(id))
      hits+=RUN.surfaces.size;
    if(hits<1 || G.riderAttached || (r.mask===3&&!live.queue.length&&!RUN.huck))return;
    const p=RB.chest.translation();
    if(!r.mask){
      earn(0,p);
      live.queue=[];
      // Relay the shock through loose scenery only. Respect sleeping props
      // until contact, indestructible scenery, and the weight of each piece.
      for(const {b,pr} of bases){
        if(!b.isEnabled()||pr.glassChunk!=null||b.mass()>52)continue;
        const a=b.translation(),d=Math.hypot(a.x-p.x,a.y-p.y,a.z-p.z);
        if(d>8.5)continue;
        live.queue.push({b,d});
      }
      live.queue.sort((a,b)=>a.d-b.d);live.queue=live.queue.slice(0,7);
    }
    while(live.queue.length&&G.simT-live.at>.04+live.queue[0].d*.055){
      const {b,d}=live.queue.shift();
      if(!b.isEnabled())continue;
      const a=b.translation(),f=b.mass()*(1-d/11);
      b.applyImpulse({x:Math.sign(a.x-p.x)*2.6*f,y:4.2*f,z:3.4*f},true);
    }
    const needed=id==='trampoline'||id==='furniture'||id==='putt'||id==='funeral'?2:3;
    if(r.mask===1&&hits>=needed&&G.simT-live.at>.1){
      earn(1,p);
      // A clean chain earns enough control for a second stunt.
      Aerial.refill(.78);
      const effect=otherSets[id][4];
      // The second link changes the next action, with no forced movement.
      if(effect==='rebound'&&!RUN.style.rebounds){
        RUN.style.window=Math.max(RUN.style.window,G.simT+.72);
        if(coarsePointer.matches)$('touch-brake').textContent='Bounce';
        RUN.style.reboundDuration=Math.max(RUN.style.reboundDuration||0,.72);
      }
      if(!settings.motion)spawnDust(V3(p.x,p.y,p.z),7,2.8,0x78dcfc);
    }
    if(r.mask===3&&RUN.huck&&secret(id))earn(2,p);
  }
  function secret(id){
    const action=otherSets[id][4];
    if(action==='roll')return RUN.aftertouch.hits>0;
    if(action==='pose')return RUN.style.poses>0;
    if(action==='rebound')return RUN.style.rebounds>0;
    return RUN.tricks.length>0;
  }
  function step(){
    if(!live||RUN?.reaction!==live.r||Replay.active||G.state==='settle')return;
    if(active())relay();
    if(live.r.mask===7)return;
    if(leadSets[live.r.id])feature();else secondary();
  }
  function secretHint(id){
    return ({roll:'score an Aftertouch follow-up',pose:'hold an air pose',rebound:'land a timed rebound',flip:'land an air trick'})[otherSets[id]?.[4]];
  }
  function tip(id=venue()){
    if(active())return (stage()===2?'20%':'45%')+' power · '+takeHints[stage()];
    if(!RUN?.reaction||Circuit.overdrive)return '';
    const spec=leadSets[id];
    if(!spec)return book[id].mask===3?'Secret · Perfect bail + '+secretHint(id):'';
    if(book[id].mask===3)return 'Secret · '+spec[4];
    if(id==='mall')return 'Try 15% · Bail on orange to hit the fountain';
    return spec[3]+' · '+(id==='bowling'?'Try 90%':'Try 70%');
  }
  function write(){
    try{localStorage.setItem(key,JSON.stringify(book));return true}catch{return false}
  }
  function finish(){
    const r=RUN.reaction;
    if(!r || r.closed)return;
    r.closed=true;
    const record=book[r.id];
    r.fresh=r.mask&~record.mask;record.mask|=r.mask;
    if(r.fresh)r.unsaved=!write();
  }
  function ledger(){
    const r=RUN.reaction;if(!r?.mask)return '';
    const names=(leadSets[r.id]||otherSets[r.id]).slice(0,3).filter((_,i)=>r.mask&(1<<i));
    return `<p class="lane-score"><b>${names.join(' · ')}</b> +${fmt(r.points)} pts${r.fresh?' · '+(r.unsaved?'Session only':'New discovery'):''}</p>`;
  }
  function report(done,score){
    const r=RUN.reaction, id=r.id,record=book[id];
    const res=scoreTake(done,score,r.advanced,stage());
    if(stage()>0||r.advanced){
      res.panels=['low','high'].map(tag=>{
        const b=live.items[tag],p=b.translation(),q=b.rotation(),v=b.linvel();
        if(Math.abs(p.x)>6||p.z<.75||p.z>12||p.y<.04||p.y>1.1||
          (p.z<6.6&&Math.abs(p.x)<2.5)||Math.hypot(v.x,v.y,v.z)>1)return null;
        return {xyz:[p.x,p.y,p.z],q:{x:q.x,y:q.y,z:q.z,w:q.w}};
      });
    }
    const old=record.best;
    if(res.last&&res.sum>old){record.best=res.sum;res.saved=write()}
    const line=res.last?(res.sum>old?(res.saved?'New event best':'Best this session'):'Best '+fmt(old)):
      res.hit?['Shortcut open · Next up, tip the shelf','Shelf down · Next up, jump the ramp'][stage()]:
      'Retry to change this take, or keep the current layout.';
    if (id === 'barn' && res.last && !booked.receipt && res.sum > 0) {
      booked.receipt = Premiere.appearance('barn-wreck', 4);
    }
    const splits=[...done,res];
    const html=`<section class="tour-score take-report"><div><span>Three Takes, One Wreck · ${res.last?'Final score':'Take '+splits.length+' / 3'}</span><b>${fmt(res.sum)} pts</b></div>
      <div class="tour-splits">${takeGoals.map((_,i)=>`<div class="tour-split ${i===done.length?'now':''}">Take ${i+1}<b>${splits[i]?(splits[i].hit?'★ ':'')+fmt(splits[i].score+splits[i].bonus):'—'}</b></div>`).join('')}</div>
      <div>${res.hit?'+'+fmt(res.bonus)+(res.perfect?' incl. 10,000 sweep':'')+' · ':''}${line}</div>${booked.receipt?'<div>'+booked.receipt+'</div>':''}</section>`;
    return {res,html};
  }
  const tally=m=>(m&1)+((m>>1)&1)+((m>>2)&1);
  function intro(picture){
    const count=Object.values(book).reduce((s,r)=>s+tally(r.mask),0);
    return `<p class="wr-lead">Break the wall. Tip the shelf. Use it as a ramp. <b>Next take</b> keeps the damage. Retry rewinds it.</p>
    <div class="wr-select">${Object.entries(leadSets).map(([id,v],i)=>`<button data-wreck="${id}" ${!i?'data-pad-default':''}>
    ${picture(id)}<span><small>${COURSES[id].name}</small><b>${v[0]}</b>${v[3]}.<em>${book[id].best?'Best '+fmt(book[id].best):'Start three takes'}</em></span></button>`).join('')}</div>
    <details class="wr-book"><summary>Chain reactions · ${count} / ${Object.keys(book).length*3} discoveries</summary>
    <p>Play free Crash Arcade on any course. Start a reaction, follow it up, then find the secret. In Three Takes each objective also pays once. Clear all three for 10,000 extra.</p>
    ${Object.entries({...leadSets,...otherSets}).map(([id,v])=>{
      const mask=book[id].mask;
      const target=leadSets[id]?v[3]:id==='trampoline'?'Bounce on two beds':id==='furniture'?'Tip two bookcases or chairs':id==='putt'?'Move two golf balls':id==='funeral'?'Move two flower stands':`Set off a chain of three · ${v[3]}`;
      return `<div><b>${COURSES[id].name}${id==='ramp'?' · Wheelchair':''}</b><span>${target}</span><strong>${v.slice(0,3).map((n,i)=>mask&(1<<i)?'✓ '+n:i===2?'???':n).join(' / ')}</strong>
      ${mask===3?'<em>Hint · '+(leadSets[id]?v[4]:'Perfect bail + '+secretHint(id))+'</em>':''}</div>`;
    }).join('')}</details>`;
  }
  return {get active(){return active()},get stage(){return stage()},get goal(){return takeGoals[stage()]},get id(){return booked?.id},
    carton(i){return live?.r.id==='barn' ? live.items['pack'+i] : null;},
    start,accept,arm,setup,contact,step,tip,finish,ledger,report,intro,leave(){booked=null;clear()}};
})();
