// Emergency Dispatch borrows a Safety venue + ride, never a regular trial's score slot.
// Every call ends on its own decisive physics event. Wait for the actual crossing or
// the first touchdown, not a later bounce or a slide past the target.
const DispatchRules = (() => {
  const key = 'ff-dispatch-v1', local = {};
  const calls = [
    {id:'catch', course:'loading-dock', name:'Human Catch', radio:'Dock 7', charge:.6,
      goal:'Slide the blue mat under the falling rider.', tip:'Move the mat toward the middle. Let go when you see SET.'},
    {id:'cargo', course:'garage', name:'Fragile Cargo', radio:'Delivery', charge:.18,
      goal:'Deliver the TV through EXIT in one piece.', tip:'The cart starts lined up. Hold the brake before the first bump and keep it down.'},
    {id:'train', course:'skatepark', name:'Last Train', radio:'Platform 3', deadline:2.9,
      goal:'Beat the train across the green line.', tip:'Keep straight. Release near full power and leave the brake off.'},
    {id:'gurney', course:'ramp', name:'Runaway Gurney', radio:'Mercy ER', charge:.69,
      goal:'Roll into the bay with the patient aboard at 6 m/s or less.', tip:'Start braking right away. Keep the gurney between the rails.'},
    {id:'mall', course:'mall', name:'Mall Evacuation', radio:'Food court', charge:.065,
      goal:'Dodge the falling sign and land on the floating mat.', tip:'Wait for the launch, then steer toward the blue mat. A short tap goes a long way.'},
    {id:'save', course:'loading-dock', name:'The Impossible Save', radio:'Free fall', charge:.6,
      goal:'Take over in midair. Brace on green before impact.', tip:'Wait for the green ring and hold brace until impact. A perfect brace earns full marks.'},
  ];
  function records(){
    let saved;
    try { saved=JSON.parse(localStorage.getItem(key)); } catch {}
    const out={};
    for(const {id} of calls){
      const n=saved?.[id];
      out[id]=Math.max(local[id]||0, Number.isInteger(n)&&n>0&&n<=100?n:0);
    }
    return out;
  }
  function bank(id,points){
    const all=records(), prev=all[id];
    if(!Object.hasOwn(all,id)||!Number.isInteger(points)||points<=prev||points>100) return false;
    all[id]=local[id]=points;
    try { localStorage.setItem(key,JSON.stringify(all)); } catch {}
    return true;
  }
  function verdict(c,x) {
    const yes=(detail,points=100)=>({ok:true,detail,points:Math.max(1,Math.min(100,Math.round(points)))}),
      no=detail=>({ok:false,detail,points:0});
    if(c.id==='catch'||c.id==='mall'){
      if(c.id==='mall'&&x.hitSign) return no('Caught in the falling display.');
      if(x.grade==='bull') return yes('Bullseye! Dead center on the mat.');
      if(x.grade==='mat') return yes(c.id==='catch'?'Caught on the mat.':'Clear of the display. Landed on the mat.',80);
      return no(Number.isFinite(x.miss)?`Missed the mat by ${x.miss.toFixed(1)} m.`:'The rider missed the mat.');
    }
    if(c.id==='save') return x.brace==='perfect'?yes('Perfect brace. The dock crew is impressed.'):
      x.brace==='good'?yes('Good brace. Wait a little longer for a perfect save.',80):
      no(x.brace==='early'?'Braced too early.':'No brace at impact.');
    if(c.id==='train') return x.crossed&&x.elapsed<=c.deadline?
      yes(`Made it with ${(c.deadline-x.elapsed).toFixed(2)} s left.`,70+40*(c.deadline-x.elapsed)):
      no('The train left without you.');
    if(!x.seated) return no(c.id==='cargo'?'The TV went flying.':'The patient left the gurney.');
    if(c.id==='cargo'&&x.integrity<=0) return no('The screen cracked on the ramp.');
    if(!x.crossed) return no('Missed the green line.');
    if(c.id==='cargo') return yes(`TV delivered with ${Math.max(0,Math.round(x.integrity))}% screen health.`,x.integrity);
    const speed=x.speed.toFixed(2)+' m/s';
    return x.speed<=6?yes(`Patient delivered at ${speed}.`,100-Math.abs(x.speed-3.4)*12):no(`Too fast at the line · ${speed}.`);
  }
  // Time over the safe speed, weighted by overspeed. Avoid a single noisy substep breaking the TV.
  const wear=(health,speed,h)=>Math.max(0,health-h*Math.max(0,speed-5.4)*18);
  return {calls,records,bank,verdict,wear};
})();

const Dispatch = (() => {
  const {calls,records,bank,verdict,wear}=DispatchRules;
  let call=null, previous=null, model=null, lastCue='', side=1;
  const button=document.createElement('button');
  button.type='button'; button.id='dispatchbtn'; button.hidden=true;
  button.setAttribute('aria-haspopup','dialog');
  button.innerHTML='Emergency Dispatch<small>Six quick rescue calls</small>';
  $('carebtn').after(button);
  const panel=document.createElement('dialog');
  panel.id='dispatch'; panel.setAttribute('aria-labelledby','dispatch-title');
  document.body.append(panel);
  const css=document.createElement('style');
  css.textContent=`
  #dispatch {box-sizing:border-box;position:fixed;inset:0;margin:auto;padding:clamp(11px,3.3vw,24px);width:min(680px,95vw);max-width:95vw;max-height:93dvh;border:1px solid #507a87;border-radius:17px;color:#fff;background:linear-gradient(140deg,#102738,#111a2f);box-shadow:0 24px 110px #020817b0;overflow:auto;overscroll-behavior:contain;font-family:Inter,system-ui}
  #dispatch::backdrop {background:#000b18be}
  #dispatch header {display:flex;align-items:center;gap:8px;justify-content:space-between;margin:0 0 11px}
  #dispatch h2 {font:400 clamp(15px,4.8vw,23px)/1.12 Bungee,system-ui;color:#fff;text-align:left;margin:4px 0;border:none}
  #dispatch small,.dispatch-summary small {display:block;text-transform:uppercase;letter-spacing:.095em;color:#87f2d2;font:800 11px/1.3 Inter,system-ui}
  #dispatch .calls {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
  #dispatch button {cursor:pointer;background:#24334a;border:1px solid #466079;border-radius:9px;padding:10px;color:#f5faff;font:700 13px/1.38 Inter,system-ui;text-align:left}
  #dispatch [data-call] {background:linear-gradient(110deg,#213c51,#1b2844);display:grid;gap:4px;align-content:start;padding:13px;min-height:100px;position:relative;overflow:hidden}
  #dispatch [data-call]::before{content:'';position:absolute;inset:0 auto 0 0;width:3px;background:#ff824a}
  #dispatch [data-done]::before{background:#82f1d3}
  #dispatch button strong {font:400 15px/1.3 Bungee,system-ui}
  #dispatch button span {font:550 13px/1.38 Inter,system-ui;color:#d5e2f3}
  #dispatch [data-call] small {display:flex;justify-content:space-between;gap:6px;letter-spacing:.035em}
  #dispatch small i {color:#ffd367;font-style:normal}
  #dispatch button:hover,#dispatch button:focus-visible {background:#2f4c61;outline:2px solid #b5fff2;outline-offset:0}
  #hud[data-dispatch] #air-panel,#hud[data-dispatch] #judges,#hud[data-dispatch] #feed,#hud[data-dispatch] #safety-dashboard,
  #hud[data-dispatch]:not([data-dispatch=save]) #brace-ring {display:none!important}
  #hud[data-dispatch] #hint .dispatch-ask{color:#8dffdc;font-size:1.08em}
  #report .dispatch-summary {width:min(510px,93vw);background:#375a73;padding:2px;border-radius:10px}
  #report .dispatch-summary .paper {max-height:88dvh;background:linear-gradient(140deg,#1e3d50,#0d1a32);color:white;border-top:5px solid var(--dispatch-accent);text-align:left}
  #report .dispatch-summary h2 {color:var(--dispatch-accent);font:400 clamp(21px,5vw,32px)/1.2 Bungee,system-ui;border:0;margin:13px 0 6px}
  #report .dispatch-summary p {font:550 15px/1.43 Inter,system-ui;margin:7px 0 13px}
  #report .dispatch-summary .quiet {color:white;background:#1a3046;border:1px solid #7591a6}
  #report .dispatch-summary .dispatch-tip {color:#b9d3e6;border-left:2px solid #6586a2;padding:5px 12px;font-size:13px}
  #report .dispatch-summary .report-actions {margin-top:20px}
  @media(max-width:520px){#dispatch .calls{grid-template-columns:minmax(0,1fr);gap:7px}#dispatch [data-call]{min-height:0;padding:9px 11px;gap:2px}}
  @media(max-width:360px){#title[data-screen=safety] .alt-modes{flex-direction:column}}
  `;
  document.head.append(css);
  function open(){
    if(G.state!=='title'||panel.open) return;
    const marks=records(), solved=calls.filter(c=>marks[c.id]).length;
    panel.innerHTML=`<header><div><small>✚ Safety · ${solved} of ${calls.length} cleared</small><h2 id="dispatch-title">Emergency Dispatch</h2></div>
    <button data-back type="button">Back</button></header>
    <div class="calls">${calls.map((c,i)=>`<button type="button" data-call="${c.id}" ${marks[c.id]?'data-done':''}>
    <small>0${i+1} / ${c.radio} <i>${marks[c.id]?'✓ '+marks[c.id]+'/100':''}</i></small>
    <strong>${c.name}</strong><span>${c.goal}</span></button>`).join('')}</div>`;
    panel.showModal(); UI.sound('open');
    (panel.querySelector('[data-call]:not([data-done])')||panel.querySelector('[data-call]')).focus();
  }
  button.onclick=open;
  panel.onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.dataset.call) begin(b.dataset.call); else panel.close();
  };
  panel.addEventListener('keydown',e=>e.stopPropagation());
  function pad(pad,pressed,just){
    UI.pad(pad,pressed,just);
    if(just(0)) UI.press();
    else if(just(1)||just(9)) panel.close();
  }
  function begin(id){
    const next=calls.find(c=>c.id===id);
    if(!next || G.state!=='title'||Circuit.active||Iron.active||Tutorial.active)return;
    if(panel.open)panel.close();
    Home.route('safety'); TrialSkills.leave(); Drill.end(); enableGameAudio();
    previous={course:activeCourse.id,ride:Vehicles.current.id};
    call=next;
    side=Math.random()<.5?-1:1;
    Vehicles.set(call.id==='gurney'?'gurney':'cart',false);
    selectCourse(call.course); activeCourse.enter?.(); Warm.soon();
    showLayer('title',false);
    startRun();
  }
  function releaseModel(){
    if(!model)return;
    model.removeFromParent();
    model.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.map?.dispose();o.material.dispose();}});
    model=null;
  }
  function leave(){
    if(!call)return;
    releaseModel(); call=null; delete $('hud').dataset.dispatch;
    SafetyMat.hide();
    Vehicles.set(previous.ride,false); selectCourse(previous.course); activeCourse.enter?.(); previous=null;
    Ghost.reset(); Ghost.hide(); Warm.soon();
  }
  function block(x,y,z,w,h,d,color){
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),std(color,.6,.1));
    mesh.position.set(x,y,z); model.add(mesh); return mesh;
  }
  // Font, color bands and cracks are drawn once on each physical sign or screen.
  function sign(w,h,text,back,face,x,y,z,crack=false){
    const cv=document.createElement('canvas');cv.width=512;cv.height=192;
    const g=cv.getContext('2d');
    g.fillStyle=back; g.fillRect(0,0,512,192);
    if(!crack){
      g.fillStyle=face;
      if(call.id==='cargo'){
        ['#f1f2ef','#f7de25','#17e8ee','#06b677','#d93bf6','#e24232','#4847ea'].forEach((color,i)=>{
          g.fillStyle=color;g.fillRect(73.2*i,0,74,67);
        });
      }
      g.fillStyle=face; g.textAlign='center';g.textBaseline='middle';g.font='70px Bungee, sans-serif';
      g.fillText(text,256,call.id==='cargo'?125:96,487);
    } else {
      g.strokeStyle=face; g.lineWidth=4;
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6;g.beginPath();g.moveTo(190,66);
        for(let j=1;j<6;j++)g.lineTo(190+Math.cos(a)*55*j+11*(j%2),66+Math.sin(a)*57*j);
        g.stroke();
      }
    }
    const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex}));
    mesh.rotation.y=Math.PI;mesh.position.set(x,y,z);model.add(mesh);
    return mesh;
  }
  function scenery(){
    releaseModel();
    const id=call.id;
    if(!['cargo','train','mall'].includes(id))return;
    model=new THREE.Group();
    (id==='cargo'?cartGroup:scene).add(model);
    if(id==='cargo'){
      model.position.set(0,.75,-.59);
      block(0,0,0,1.04,.57,.12,0x1d242f);
      sign(.94,.49,'FF TV','#132c42','#fff',0,0,-.066);
      for(const x of [-.39,.39])block(x,0,-.073,.031,.59,.025,0xf3ae37);
    }else if(id==='mall'){
      model.position.set(-side*1.6, MALL_FOUNTAIN.water+.4,MALL_FOUNTAIN.z);
      block(0,1.57,0,2.92,2.98,.24,0xd64437);
      sign(2.7,1.9,'SALE!','#f34d39','#ffe698',0,1.58,-.13);
      for(const y of [.2,2.9])block(0,y,0,3.02,.16,.32,0xffcf71);
    }else{
      model.position.set(0,groundAt(0,12.6),12.6);
      block(0,1.37,0,15.4,2.65,2.45,0x244f6a);
      block(0,.74,-1.24,15.1,.22,.035,0x59ebc1);
      for(let i=-3;i<=3;i++){
        if(!i) continue;
        block(i*2.1,1.67,-1.25,1.75,.94,.05,0xb9e8f6);
        block(i*2.1,1.67,-1.3,.08,.94,.055,0x142d47);
      }
      sign(1.94,.82,'LAST','#111827','#ffdf5b',0,1.8,-1.26);
      for(const x of [-7.3,7.3])block(x,.6,-1.25,.24,.18,.035,0xff6c42);
    }
  }
  function reset(){
    if(!call)return;
    const c=call.id;
    RUN.dispatch={id:c,elapsed:0,speed:0,crossed:false,seated:true,integrity:100,side,hitSign:false};
    lastCue='';
    $('hud').dataset.dispatch=c;
    checkpointMarker.visible=!SafetyMat.has(call.course);
    // A fresh scenario has a predictable target. Retrying keeps the same side.
    if(SafetyMat.has(call.course)){
      SafetyMat.place(c==='save'?0:side,'dispatch/'+c);
      SafetyMat.current.used=true;
      if(c==='catch')SafetyMat.slide(side*2.8);
      if(c==='save')SafetyMat.hide();
    }
    scenery(); Ghost.hide();
    if(c==='cargo')G.aimYaw=-activeCourse.aimMax;
    updateTouchControls();
    guide();
  }
  function push(){
    if(call.charge!=null)G.charge=call.charge;
    if(call.id==='cargo'){
      G.aimYaw=-activeCourse.aimMax;
      cartBody.setRotation(aimQuat(G.aimYaw),true);
    }
  }
  function fall(){
    // Drop the original fully posed rider with the same velocity on every retry.
    // Only the ambulance crew's brace timing changes the landing.
    if(call.id!=='save')return;
    cartBody.setTranslation({x:0,y:5.5,z:-2},true);
    cartBody.setLinvel({x:0,y:-1.4,z:7.3},true);
    cartBody.setAngvel({x:0,y:0,z:0},true);
    poseRiderInCart();
    releaseRider(false,'falling');
    cartBody.setLinvel({x:2.5,y:-3,z:2},true);
    G.cam.snap=true;
    G.timeScale=.55;
  }
  function touch(){
    if(!call)return;
    const id=call.id, ready=G.state==='aim', inAir=G.state==='ragdoll', riding=G.state==='rolling';
    $('touch-action').hidden=!ready&&!(inAir&&id==='save');
    $('touch-action').textContent=ready?(id==='train'?'Hold to push':'Start'):'Hold to brace';
    $('touch-steering').hidden=!((id==='catch'&&(riding||inAir))||(id==='mall'&&inAir)||(id==='gurney'&&riding));
    $('touch-forward').hidden=$('touch-back').hidden=true;
    $('touch-brake').hidden=!riding||!['gurney','cargo'].includes(id);
  }
  function hint(msg,sub='',meter=false){
    const cue=msg+sub;
    if(lastCue===cue)return;
    lastCue=cue;
    HUD.hint(`<div class="dispatch-ask">${msg}</div>${sub?`<small class="sg-detail">${sub}</small>`:''}${meter?'<div class="power-track"><div id="meter" aria-hidden="true" style="--sweet:80%;--sweet-w:20%"><i></i><b></b></div><span class="power-value">0%</span></div>':''}`);
  }
  function guide(){
    const x=RUN.dispatch;
    if(!x)return;
    const id=call.id;
    const arrows=safetyKey('← →','Stick ← →','‹ ›');
    const label=(main,caption)=>{setHudText($('score'),main);setHudText($('scorelbl'),caption)};
    $('safety-dashboard').hidden=true;
    if(x.result){
      label(x.result.ok?'SAVED':'MISSED',call.name);
      hint(x.result.detail);
      return;
    }
    if(id==='train')label(Math.max(0,call.deadline-x.elapsed).toFixed(2)+' s','Train departs');
    if(id==='cargo')label(Math.max(0,Math.round(x.integrity))+'%','TV screen');
    if(id==='gurney')label(x.speed.toFixed(1)+' m/s','Bay limit · 6 m/s');
    if(id==='catch'){
      const delta=SafetyMat.current.x;
      label(Math.abs(delta)<=.5?'SET':Math.abs(delta).toFixed(1)+' m','Mat to center');
    }
    if(id==='mall')label(side>0?'← LEFT':'RIGHT →','Safe side');
    if(id==='save')label(x.brace?'HIT':G.braced?'HOLD':G.state==='aim'?'READY':SafetyAir.ringState()==='now'?'NOW':'WAIT','Brace on green');
    if(G.state==='aim'){
      if(id==='train')return hint(`Hold ${pushKey()} · Release at 80–100%`,call.goal,true);
      return hint(call.goal,`Tap ${safetyKey('Space','A','Start')} · ${id==='save'?'Start in midair':'The ride starts automatically'}`);
    }
    if(id==='catch'){
      const delta=SafetyMat.current.x;
      return Math.abs(delta)<=.5?hint('✓ Centered · Release the arrows'):
        hint(delta>0?'Move the mat right →':'← Move the mat left',arrows+' move the mat, the rider flies straight');
    }
    if(id==='train')return hint('Coast through the green line','The train leaves when the clock runs out');
    if(id==='cargo'||id==='gurney'){
      const held=!!brakeInput();
      return hint((held?'Braking · Keep holding ':'Hold ')+brakeKey(), id==='cargo'?'Cushion the TV over the bumps':'Stay aboard through the green line');
    }
    if(id==='mall'){
      if(G.state==='rolling')return hint('Wait for the edge','Steer in the air when the sign falls');
      const t=Aerial.landIn(),p=RB.pelvis.translation(),v=RB.pelvis.linvel();
      const dx=SafetyMat.current.x-p.x-v.x*(Number.isFinite(t)?Math.min(1.5,t):0);
      return Math.abs(dx)<.58?hint('✓ On target · Release the arrows'):hint(dx>0?'← Steer left':'Steer right →',arrows+' guide the rider onto the mat');
    }
    if(id==='save'){
      const state=SafetyAir.ringState();
      if(G.braced)return hint(state==='early'?'Release · Wait for green':`Keep holding ${braceKey()}`);
      return state==='now'?hint(`Hold ${braceKey()} now`):hint('Wait for the green ring','Then hold '+braceKey());
    }
  }
  function step(h){
    const x=RUN.dispatch;
    if(!x||G.state==='aim')return;
    if(x.result)return;
    const id=call.id, p=RB.chest.translation(), v=cartBody.linvel(), stage=Safety.stage(call.course);
    x.elapsed+=h;
    x.speed=Math.hypot(v.x,v.z);x.seated=G.riderAttached;
    x.crossed=p.z>=stage.checkpoint && Math.abs(p.x-(stage.x??0))<=stage.width/2;
    if(id==='cargo'){
      x.integrity=wear(x.integrity,x.speed,h);
      if(!x.seated)x.integrity=0;
      if(x.integrity<=0)sign(.94,.49,'','#101723','#eee',0,0,-.07,true);
    }
    if(id==='catch'&&!RUN.safe?.target){
      const dx=steerInput();
      if(dx)SafetyMat.slide(clamp(SafetyMat.current.x-dx*3.5*h,-3.8,3.8));
    }
    if(id==='mall'&&G.state==='ragdoll'){
      // Swing down across the opposite half of the fountain. Contact with the
      // footprint closes the call even if the body bounces over to the safe side.
      x.fallTime=(x.fallTime||0)+h;
      model.rotation.x=-1.51*clamp((x.fallTime/.65)**2,0,1);
      if(Math.abs(p.x-model.position.x)<1.5&&p.y<2&&p.z>MALL_FOUNTAIN.z-3&&p.z<MALL_FOUNTAIN.z+.25)x.hitSign=true;
    }
    if(id==='train')model.position.x=Math.max(0,x.elapsed-call.deadline+.30)**2*9;
    const target=RUN.safe?.target;
    if(target){x.grade=target.grade; x.miss=target.miss;}
    // Grade the actual hold even if the first soft contact never triggered the
    // injury system's hard-hit threshold. Touchdown itself is the endpoint.
    if(id==='save'){
      x.held=G.braced?(x.held||0)+h:0;
      if(RUN.safe?.landing)x.brace=!x.held?'none':x.held<=SafetyAir.PERFECT_WINDOW?'perfect':x.held<=SafetyAir.GOOD_WINDOW?'good':'early';
    }
    const done=(id==='gurney'||id==='cargo')?x.crossed||!x.seated||x.integrity<=0:
      id==='train'?x.crossed||x.elapsed>=call.deadline:id==='save'?!!x.brace:!!target||x.hitSign;
    if(done||x.elapsed>18||G.state==='settle'){
      x.result=verdict(call,x);
      G.flightHint=false;
      $('pop').classList.remove('show');
      G.state='settle';G.endT=.32;G.titleT=0;
      updateTouchControls();
      UI.sound(x.result.ok?'record':'deny');
    }
  }
  function animate(){
    const x=RUN.dispatch;
    if(x?.result&&call.id==='train'&&!x.result.ok)model.position.x=Math.min(21,(G.endT-.02)**2*16);
  }
  function report(){
    const x=RUN.dispatch, score=x.result||verdict(call,x), i=calls.indexOf(call);
    const pb=score.ok&&bank(call.id,score.points);
    const all=records(), count=calls.filter(c=>all[c.id]).length;
    const next=calls.slice(i+1).concat(calls.slice(0,i)).find(c=>!all[c.id]);
    // No Replay.finish, Ghost.finish, ordinary medals, tutorial or payouts.
    $('report').innerHTML=`<div class="board dispatch-summary" data-cleared="${score.ok}" style="--dispatch-accent:${score.ok?'#82ffda':'#ffb58b'}">
    <div class="paper" tabindex="-1"><small>✚ Dispatch / ${call.name}</small>
    <h2>${score.ok?'Call cleared':'Try again'}</h2>
    <p>${score.detail}</p>
    ${score.ok?'':`<p class="dispatch-tip">${call.tip}</p>`}
    <small>${score.ok?score.points+'/100 · ':''}${pb?'New best':'Best '+all[call.id]+'/100'} · ${count} of ${calls.length} cleared</small>
    <div class="report-actions">
      ${score.ok&&next?`<button type="button" class="btn" data-pad-default id="dispatch-next">Next call</button>`:''}
      <button type="button" class="${score.ok&&next?'quiet':'btn'}" id="againbtn">Retry (R)</button>
      <button type="button" class="quiet" id="dispatch-list">All calls</button>
      <button type="button" class="quiet" id="coursesbtn">Courses</button>
    </div></div></div>`;
    showLayer('report',true);
    $('hud').classList.add('hidden'); $('settingsbtn').hidden=true;
    updateTouchControls(); quietBeds(); AU.ding();
    $('againbtn').onclick=startRun;
    $('coursesbtn').onclick=()=>openCoursePicker(true);
    $('dispatch-list').onclick=()=>{openCoursePicker(); $('more-modes').click(); open();};
    if($('dispatch-next'))$('dispatch-next').onclick=()=>{openCoursePicker();begin(next.id);};
    ($('dispatch-next')||$('againbtn')).focus({preventScroll:true});
  }
  function help(){
    $('help-route').innerHTML=`<strong>${call.name} · ${call.goal}</strong>${call.tip}`;
  }
  return {open,begin,reset,guide,leave,pad,step,report,push,fall,touch,help,animate,records,
    get active(){return call;},get visible(){return panel.open;},
    steer(){return (call.id==='mall'&&G.state==='ragdoll')||(call.id==='gurney'&&G.state==='rolling')?steerInput():0;},
    braking(){return call.id==='gurney'||call.id==='cargo';}};
})();
