// The Style score uses deliberate moves and never multiplies injury points.
const Style=(()=>{
  const KEY='ff-stunts-v1', MASTERY='ff-stunt-mastery-v1', TAU=Math.PI*2;
  const axes={pitch:['front','back'],roll:['roll','reverse'],yaw:['spin','counter']};
  const track=()=>({moves:[],pitch:0,roll:0,yaw:0});
  function turn(t,axis,d){
    t[axis]+=d;
    if(Math.abs(t[axis])<TAU-.55)return;
    const dir=Math.sign(t[axis]);
    t[axis]-=dir*TAU;
    const id=axes[axis][dir>0?0:1];
    t.moves.push(id);
    return id;
  }
  const moves={
    eject:['Ejector','Bail on orange',300],
    dive:['Superman','↑ + bail on orange for distance',350],
    cannon:['Cannonball','↓ + bail on orange into a flip',350],
    side:['Sidewinder','← / → + bail on orange to spin',350],
    star:['Starfish','Pose with no arrows (Shift)',250],
    tuck:['Tuck','Pose + ↓',300],
    reach:['High Dive','Pose + ↑',300],
    kick:['Flying Kick','Pose + either side',350],
    front:['Frontflip','Hold Space + ↑ for one turn',450],
    back:['Backflip','Hold Space + ↓ for one turn',450],
    roll:['Barrel Roll','Hold Space + either side',400],
    spin:['Flat Spin','Finish a 360° twist',450],
    crashdown:['Crashdown','Tap Space alone in midair to slam down',450],
    rebound:['Rebound','Tap Space on impact (+ arrow to aim)',500],
  };
  const signatures={
    express:['Air Mail','Superman → High Dive','dive','reach'],
    human:['Human Bowling','Cannonball → Tuck','cannon','tuck'],
    ninja:['Spin Cycle','Sidewinder → Flying Kick','side','kick'],
    firework:['Firework','Ejector → Starfish → Rebound','eject','star','rebound'],
    rewind:['Return to Sender','Frontflip → Backflip','front','back'],
    aftershock:['Aftershock','Crashdown → Rebound','crashdown','rebound'],
    rebounder:['Second Act','Rebound → any pose','rebound','pose'],
  };
  function reset(){
    RUN.cartWrecks=0;
    if(isSafety()||Daily.active||Career.active||Tutorial.active||(Circuit.active&&!Circuit.stunt&&!Circuit.championship&&!Circuit.overdrive&&!Circuit.wreck))return;
    RUN.style={moves:[],mult:1,raw:0,poses:0,rebounds:0,load:0,poseTime:0,window:-1,seen:new Set()};
  }
  function credit(id){
    const t=RUN.style;
    if(!t||t.moves.length>=24)return;
    const fresh=!t.seen.has(id);
    if(!fresh && t.moves.includes(id,t.moves.indexOf(id)+1))return;
    t.moves.push(id); t.seen.add(id);
    t.mult=Math.min(6,1+(t.seen.size-1)*(Circuit.has('showtime')?1:.5));
    t.raw+=fresh?moves[id][2]:Math.round(moves[id][2]/4);
    const pose=['kick','reach','star','tuck'].includes(id);
    if(pose)t.poses++;
    if(!t.signature){
      for(const [key,[,,...seq]] of Object.entries(signatures)){
        if(seq.length>t.moves.length||!seq.every((s,i)=>s==='pose'?pose:t.moves.at(i-seq.length)===s))continue;
        t.signature=key;t.raw+=1000;
        HUD.pop(signatures[key][0].toUpperCase(),'+1,000 style · '+signatures[key][1]);
        SFX.cheer(.65,.08);break;
      }
    }
    if(RUN.odKit)DriveKit.credit(RUN.odKit,t,pose,fresh);
    if(AU.ctx)AU.tone('triangle',360+t.mult*80,550+t.mult*120,.09,.14);
  }
  function prepare(perfect = false){
    const t=RUN.style;
    if(!t)return;
    if(!perfect && t.load<.2)return;
    t.side=steerInput();
    t.launch=Math.abs(t.side)>.3?'side':foreAftInput()>.3?'dive':foreAftInput()<-.3?'cannon':'eject';
  }
  function launch(){
    const id=RUN.style?.launch;
    if(!id)return null;
    credit(id);
    return {lift:id==='eject'?2.25:1,forward:id==='dive'?3:0,pitch:id==='cannon'?4.6:0,yaw:id==='side'?RUN.style.side*6:0};
  }
  // Paired spring impulses move the limbs relative to the torso without creating thrust.
  function pose(id,h){
    const torso=RB.chest,p=torso.translation(),v=torso.linvel(),q=torso.rotation();
    const target=V3(), reaction={x:0,y:0,z:0};
    function pull(k,x,y,z){
      const b=RB[k],a=b.translation(),u=b.linvel();
      target.set(x,y,z).applyQuaternion(q);
      target.set((p.x+target.x-a.x)*100+(v.x-u.x)*8,(p.y+target.y-a.y)*100+(v.y-u.y)*8,(p.z+target.z-a.z)*100+(v.z-u.z)*8);
      target.clampLength(0,52).multiplyScalar(h*b.mass());
      b.applyImpulse(target,true);
      reaction.x-=target.x;reaction.y-=target.y;reaction.z-=target.z;
    }
    for(const side of [-1,1]){
      const suffix=side===1?'L':'R';
      if(id==='tuck'){
        pull('forearm'+suffix,side*.16,-.14,.36);pull('shin'+suffix,side*.12,-.43,.35);
      }else{
        const reach=id==='reach',kick=id==='kick'&&side===1;
        pull('forearm'+suffix,side*(reach?.16:.68),reach?.56:.19,reach?.23:0);
        pull('foot'+suffix,side*(id==='star'?.54:.12),kick?-.33:-1.12,kick?.88:-.07);
      }
    }
    torso.applyImpulse(reaction,true);
  }
  function contact(dv){
    const t=RUN.style;
    if(!t||G.state!=='ragdoll'||dv<3.2||G.releaseT<.09||G.simT<(t.cool??0)||t.rebounds>=(RUN.odKit?DriveKit.taps(RUN.odKit):Circuit.has('spring')?2:1)||t.window>0)return;
    t.reboundDuration=RUN.odKit ? DriveKit.windowTime(RUN.odKit) : .65;
    t.window=G.simT+t.reboundDuration;
  }
  function step(h){
    const held=!!brakeInput();
    if(Circuit.care){
      if(held&&!RUN.wasBrake&&!RUN.recovered&&G.state==='ragdoll'&&Aerial.airborne()){
        RUN.recovered=true; RUN.coverUntil=G.simT+(Circuit.has('reflex')?1.3:.65);
        Aerial.recover();
        HUD.pop('RECOVERY','rotation slowed · impact shield');
      }
      RUN.wasBrake=held;
      return;
    }
    const t=RUN.style;
    if(!t){
      // Tutorial and unscored modes use the same limb motion without adding Style points.
      if(flightInput.pose && G.state==='ragdoll' && Aerial.airborne() && !G.wantsFlail && Aerial.spend(h*.55))
        pose(flightInput.pose,h);
      return;
    }
    const tap=t.reboundTap;
    t.held=held; t.reboundTap=null;
    if(G.state==='rolling') return;
    if(G.state!=='ragdoll')return;
    const tapped=t.window>0 && tap?.window===t.window;
    if(!tapped&&t.window>0&&t.window<G.simT){
      t.window=-1;
    }
    if(t.window>0&&tapped){
      t.rebounds++;t.window=-1;t.cool=G.simT+.4;
      const boost=Math.max(2,6-RB.chest.linvel().y);
      const {side,lean}=tap, tilt=Math.hypot(side,lean);
      let dx=0, dz=0, aimed=false;
      if(tilt>.3){
        const facing=camera.getWorldDirection(V3());
        const norm=Math.hypot(facing.x,facing.z)*tilt;
        if(norm>.001){
          dx=(facing.x*lean-facing.z*side)/norm;
          dz=(facing.z*lean+facing.x*side)/norm;
          aimed=true;
          const label=Math.abs(side)>Math.abs(lean)?(side>0?'right':'left'):(lean>0?'forward':'back');
          Aftertouch.trackBounce(dx,dz,label);
        }
      }
      const push=aimed ? 5.5*(RUN.odKit?DriveKit.roll(RUN.odKit):1) : 0;
      const up=Math.min(10,boost)*(Circuit.has('chiro')?1.3:1);
      for(const k of ORDER)RB[k].applyImpulse({x:dx*push*RB[k].mass(),y:up*RB[k].mass(),z:dz*push*RB[k].mass()},true);
      const priorSignature = t.signature;
      Aerial.refill(RUN.odKit ? DriveKit.recharge(RUN.odKit) : .55);credit('rebound');
      if(RUN.odKit?.rules>=4)DriveKit.rebound(RUN.odKit,t.rebounds);
      SFX.rebound?.();
      const flip=RUN.odKit?.crooked&&t.rebounds===3;
      if(flip)RUN.odKit.invertUntil=G.simT+.33;
      if(flip || priorSignature === t.signature) HUD.pop(flip?'GRAVITY REVERSED':aimed?'AIM BOUNCE!':'BOUNCE!','air control recharged');
      return;
    }
    // A pose is separate from the brake input, so it cannot prime a load or fire a rebound.
    if (held && !G.wantsFlail) flightInput.reset();
    const autoPose = flightInput.pose;
    if((!held&&!autoPose)||!Aerial.airborne()||G.wantsFlail||(RUN.odKit?.model!==2&&!Aerial.spend(h*(RUN.odKit?.model ? .275 : .55)))){
      t.pose=null;t.poseTime=0;return;
    }
    const id=autoPose || directionPose(steerInput(),foreAftInput());
    if(t.pose!==id){t.pose=id;t.poseTime=0}
    pose(id,h);
    if(t.poseTime<.16&&(t.poseTime+=h)>=.16)credit(id);
  }
  function points(){
    return Math.round(RUN.style.raw*RUN.style.mult);
  }
  function score(){
    return points()+RUN.tricks.reduce((n,t)=>n+t.pts,0);
  }
  function recap(){
    const t=RUN.style;
    if(!t)return '';
    const lesson=StuntSchool.recap(t);
    if(!t.moves.length)return lesson;
    const list=t.moves.map(id=>moves[id][0]).join(' → ');
    return `${lesson}<section class="tour-score stunt-summary"><div><span>${t.signature?signatures[t.signature][0]:'Style chain'} · ${t.mult}× Style</span><b>+${fmt(points())}</b></div>
      <div>${list}</div>${t.fresh?`<div class="tv-inventory">${t.fresh} new in Stunt Book</div>`:''}
      ${t.promotions?.length?`<div class="tv-inventory">${t.promotions.join(' · ')}</div>`:''}</section>`;
  }
  function heldHint(){
    return '';
  }
  function label(){
    const t=RUN.style;
    if(!t)return '';
    if(StuntSchool.current&&!(t.window>0))return StuntSchool.coach(t);
    if(G.state==='rolling')return heldHint(t);
    if(t.window>0)return coarsePointer.matches?'BOUNCE NOW!':`BOUNCE · ${Bindings.label('Space').toUpperCase()} / A`;
    const id=t.pose||t.moves.at(-1);
    return id?moves[id][0]+' · '+t.mult+'× Style':'';
  }
  function saved(){
    try{const a=JSON.parse(localStorage.getItem(KEY));return Array.isArray(a)?a:[]}catch{return []}
  }
  const entries={...moves,...signatures};
  const rank=n=>n>=5?'Gold':n>=3?'Silver':n>=1?'Bronze':'Untried';
  // Original collections did not count repeats. Keep every discovery at Bronze or higher.
  function progress(){
    const found=new Set(saved());
    let counts;
    try{ counts=JSON.parse(localStorage.getItem(MASTERY)) }catch{}
    return Object.fromEntries(Object.keys(entries).map(id=>{
      const n=counts?.[id];
      const count=Number.isSafeInteger(n)&&n>0?Math.min(n,5):1;
      return [id,found.has(id)?count:0];
    }));
  }
  function finish(){
    const t=RUN.style;
    if(!t?.moves.length)return 0;
    if((typeof Party!=='undefined'&&Party.active)||(typeof Studio!=='undefined'&&Studio.active))return points();
    if(t.finished)return points();
    t.finished=true;
    // One mark per distinct move in a completed run, even if a trick scores twice.
    const counts=progress(),ids=[...t.seen];
    if(t.signature)ids.push(t.signature);
    if(ids.every(id=>counts[id]>=5)){t.fresh=0;t.promotions=[];return points()}
    const fresh=ids.filter(id=>!counts[id]),promotions=[];
    for(const id of ids){
      const n=counts[id];
      if(n>=5)continue;
      counts[id]=n+1;
      if(n&&rank(n)!==rank(n+1))promotions.push(rank(n+1)+' · '+entries[id][0]);
    }
    try{
      if(fresh.length)localStorage.setItem(KEY,JSON.stringify([...new Set([...saved(),...fresh])]));
      t.fresh=fresh.length;
      localStorage.setItem(MASTERY,JSON.stringify(counts));
      t.promotions=promotions;
    }catch{} // A full or unavailable save must not interrupt the report.
    return points();
  }
  function book(){return StuntSchool.book()}
  return {track,turn,reset,credit,prepare,launch,contact,step,label,finish,book,score,recap,progress,rank,entries,signatures};
})();
